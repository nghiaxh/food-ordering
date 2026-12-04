import { count, eq } from "drizzle-orm";
import { aiSetting, cartItems, categories, chatMessages, foods, notifications, orderItems, orders, paymentTransactions, promotions, reviews, userAddresses, users, } from "./schema.js";
import { db, pool } from "../lib/db.js";
import { hashPassword } from "../lib/password.js";
import { businessTimeParts } from "../lib/businessTime.js";
import { bestFor, discountAmount, isValid, minOrderReached, } from "../user/pricing/engine.js";
// Moc thoi gian tuong doi de don/thong bao luon co so ngay hop le khi server chay.
const daysAgo = (n) => new Date(Date.now() - n * 24 * 3600 * 1000);
const hoursAgo = (n) => new Date(Date.now() - n * 3600 * 1000);
const minutesAgo = (n) => new Date(Date.now() - n * 60 * 1000);
// Don demo rai deu trong ngay theo gio Viet Nam thay vi phu thuoc gio chay seed.
const at = (days, hour, minute = 0) => {
    const { dayKey } = businessTimeParts(daysAgo(days));
    const hh = String(hour).padStart(2, "0");
    const mm = String(minute).padStart(2, "0");
    return new Date(`${dayKey}T${hh}:${mm}:00+07:00`);
};
// Chi chay khi bang `users` con trong; moi noi dung trong mot transaction de tranh du lieu nua voi.
// Muon nap lai: xoa volume `db_data` roi khoi dong lai container.
async function main() {
    // Dem so tai khoan truoc khi seed.
    const [totalRes] = await db.select({ value: count() }).from(users);
    if ((totalRes?.value ?? 0) > 0) {
        console.log("Da co du lieu, bo qua seed.");
        console.log(`  So tai khoan dang co: ${totalRes?.value ?? 0}`);
        console.log("  Muon nap lai du lieu demo: xoa volume db_data roi khoi dong lai container.");
        return;
    }
    await db.transaction(async (tx) => {
        // Mat khau bam bang bcrypt; tao song song trong Promise.all de giam thoi gian seed.
        const createUser = async (email, pass, fullName, phone, address, role) => {
            const [u] = await tx
                .insert(users)
                .values({ email, password: await hashPassword(pass), fullName, phone, address, role })
                .returning();
            return u;
        };
        // 13 tai khoan tao song song vi bcrypt chay cham.
        const [, , tuan, khang, thao, linh, son, trung, duc, tung, , hungvinh, hantrong] = await Promise.all([
            createUser("namnguyen@demo.com", "namnguyen", "Nguyễn Hoàng Nam", "0901000001", "Số 1 Hòa Bình, Ninh Kiều, Cần Thơ", "ADMIN"),
            createUser("huongtran@demo.com", "huongtran", "Trần Thu Hương", "0901000002", "Số 2 Trần Hưng Đạo, Cái Răng, Cần Thơ", "ADMIN"),
            createUser("tuanpham@demo.com", "tuanpham", "Phạm Văn Tuấn", "0901000003", "12 Nguyễn Văn Cừ, Ninh Kiều, Cần Thơ", "CUSTOMER"),
            createUser("khangnguyen@demo.com", "khangnguyen", "Nguyễn Minh Khang", "0901000004", "45 Mạc Cửu, Ninh Kiều, Cần Thơ", "CUSTOMER"),
            createUser("thaotran@demo.com", "thaotran", "Trần Phương Thảo", "0901000005", "78 Trần Hưng Đạo, Cái Răng, Cần Thơ", "CUSTOMER"),
            createUser("linhduong@demo.com", "linhduong", "Dương Ngọc Linh", "0901000006", "23 Hòa Bình, Bình Thủy, Cần Thơ", "CUSTOMER"),
            createUser("sonnguyen@demo.com", "sonnguyen", "Nguyễn Thanh Sơn", "0901000007", "56 Lý Tự Trọng, Ninh Kiều, Cần Thơ", "CUSTOMER"),
            createUser("trungdang@demo.com", "trungdang", "Đặng Quốc Trung", "0901000008", "89 Võ Văn Tần, Ô Môn, Cần Thơ", "CUSTOMER"),
            createUser("duchoang@demo.com", "duchoang", "Hoàng Minh Đức", "0901000009", "34 Nguyễn Trãi, Thốt Nốt, Cần Thơ", "CUSTOMER"),
            createUser("tunghoang@demo.com", "tunghoang", "Hoàng Thanh Tùng", "0901000010", "67 Trần Hưng Đạo, Ninh Kiều, Cần Thơ", "CUSTOMER"),
            createUser("nghiahoang@demo.com", "nghiahoang", "Đặng Hoàng Nghĩa", "0901000013", "Số 9 Nguyễn Việt Hồng, Ninh Kiều, Cần Thơ", "ADMIN"),
            createUser("hungvinh@demo.com", "hungvinh", "Đàm Vĩnh Hưng", "0901000011", "102 Nguyễn Văn Linh, Ninh Kiều, Cần Thơ", "CUSTOMER"),
            createUser("hantrong@demo.com", "hantrong", "Trần Trọng Hân", "0901000012", "18 Lê Bình, Cái Răng, Cần Thơ", "CUSTOMER"),
        ]);
        // 5 danh muc; `imageUrl` tro vao `client/public/images/categories/*.webp`.
        const [viet] = await tx.insert(categories).values({
            name: "Món Việt", slug: "mon-viet", imageUrl: "/images/categories/mon-viet.webp",
            description: "Cơm, phở, bún, mì và các món Việt truyền thống",
        }).returning();
        const [au] = await tx.insert(categories).values({
            name: "Món Âu", slug: "mon-au", imageUrl: "/images/categories/mon-au.webp",
            description: "Món Ý, phương Tây với thịt và rau củ",
        }).returning();
        const [uong] = await tx.insert(categories).values({
            name: "Đồ uống", slug: "do-uong", imageUrl: "/images/categories/do-uong.webp",
            description: "Nước ngọt, trà trái cây và cà phê",
        }).returning();
        const [trangMieng] = await tx.insert(categories).values({
            name: "Tráng miệng", slug: "trang-mieng", imageUrl: "/images/categories/trang-mieng.webp",
            description: "Chè và món ngọt sau bữa ăn",
        }).returning();
        const [chay] = await tx.insert(categories).values({
            name: "Món chay", slug: "mon-chay", imageUrl: "/images/categories/mon-chay.webp",
            description: "Món không dùng thịt, phục vụ người ăn chay",
        }).returning();
        // `price` dang chuoi (numeric), `spicyLevel` 0-3, `dietaryTags`/`allergens` phay-phan-cach.
        const createFood = async (name, cat, description, ingredients, price, servingSize, spicyLevel, dietaryTags, allergens, slug, available = true) => {
            const [f] = await tx.insert(foods).values({
                name, categoryId: cat.id, description, ingredients, price: String(price), servingSize, spicyLevel,
                dietaryTags, allergens, available, imageUrl: `/images/foods/${slug}.webp`,
            }).returning();
            return {
                id: f.id, name: f.name, price: f.price, imageUrl: f.imageUrl,
                categoryId: f.categoryId, categoryName: cat.name,
            };
        };
        // 32 mon; 4 mon `available = false` de demo trang thai ngung phuc vu.
        const pho = await createFood("Phở bò", viet, "Phở bò truyền thống, nước dùng hầm xương 12 giờ", "bánh phở, thịt bò, hành, quế, hồi", 65000, 1, 0, "", "gluten", "pho-bo");
        const bunCha = await createFood("Bún chả Hà Nội", viet, "Bún chả nướng than hoa ăn kèm nước mắm chua ngọt", "bún, thịt heo, nước mắm, rau sống", 60000, 1, 0, "", "", "bun-cha");
        const comGa = await createFood("Cơm gà xối mỡ", viet, "Cơm gà chiên giòn", "cơm, gà, dưa leo", 55000, 1, 0, "", "", "com-ga-xoi-mo");
        const bunBoHue = await createFood("Bún bò Huế", viet, "Bún bò cay đặc trưng miền Trung", "bún, thịt bò, giò heo, sả, ớt", 70000, 1, 3, "", "gluten", "bun-bo-hue");
        const goiCuon = await createFood("Gỏi cuốn tôm thịt", viet, "Gỏi cuốn tươi mát chấm tương đậu phộng", "bánh tráng, tôm, thịt heo, bún, rau", 45000, 2, 0, "", "hải sản,đậu phộng", "goi-cuon");
        const canhChua = await createFood("Canh chua cá lóc", viet, "Canh chua miền Tây với cá lóc, thơm, cà chua", "cá lóc, thơm, cà chua, đậu bắp", 90000, 3, 1, "ít dầu mỡ", "hải sản", "canh-chua-ca-loc");
        const rau = await createFood("Rau muống xào tỏi", chay, "Rau muống xào tỏi giòn xanh", "rau muống, tỏi", 35000, 2, 0, "chay,ít dầu mỡ", "", "rau-muong-xao-toi");
        const dauHu = await createFood("Đậu hũ sốt cà chua", chay, "Đậu hũ non sốt cà chua thanh đạm", "đậu hũ, cà chua, hành", 40000, 2, 0, "chay", "đậu nành", "dau-hu-sot-ca-chua");
        const lauThai = await createFood("Lẩu thái hải sản", viet, "Lẩu chua cay với tôm, mực, nghêu", "tôm, mực, nghêu, sả, ớt, nấm", 250000, 4, 3, "", "hải sản", "lau-thai-hai-san", false);
        const boLucLac = await createFood("Bò lúc lắc", viet, "Bò lúc lắc khoai tây chiên", "thịt bò, khoai tây, hành tây", 120000, 2, 0, "", "", "bo-luc-lac");
        const myY = await createFood("Mỳ Ý sốt bò bằm", au, "Spaghetti sốt cà chua thịt bò bằm", "mỳ Ý, thịt bò, cà chua", 85000, 1, 0, "", "gluten", "my-y-bo-bam");
        const saladCaesar = await createFood("Salad Caesar", au, "Salad rau xà lách, gà nướng, phô mai", "xà lách, gà, phô mai, sốt caesar", 75000, 1, 0, "ít dầu mỡ", "sữa,trứng", "salad-caesar", false);
        const traDao = await createFood("Trà đào cam sả", uong, "Trà đào thanh mát", "trà, đào, cam, sả", 40000, 1, 0, "chay", "", "tra-dao-cam-sa");
        const nuocCam = await createFood("Nước cam ép", uong, "Cam vắt nguyên chất", "cam", 35000, 1, 0, "chay,ít dầu mỡ", "", "nuoc-cam-ep");
        const caPhe = await createFood("Cà phê sữa đá", uong, "Cà phê phin truyền thống", "cà phê, sữa đặc", 30000, 1, 0, "", "sữa", "ca-phe-sua-da");
        const cheKhucBach = await createFood("Chè khúc bạch", trangMieng, "Chè khúc bạch hạnh nhân", "sữa, hạnh nhân, vải", 45000, 1, 0, "chay", "sữa,hạt", "che-khuc-bach");
        const comTam = await createFood("Cơm tấm sườn nướng", viet, "Cơm tấm hạt, sườn nướng mật ong", "cơm tấm, sườn heo, đồ chua, trứng ốp", 55000, 1, 0, "", "trứng", "com-tam-suon");
        const huTieu = await createFood("Hủ tiếu Nam Vang", viet, "Hủ tiếu dai, nước lèo ngọt thanh", "bánh hủ tiếu, tôm, thịt heo, trứng cút", 65000, 1, 0, "", "hải sản", "hu-tieu-nam-vang");
        const banhXeo = await createFood("Bánh xèo miền Tây", viet, "Bánh xèo giòn, nhân tôm giá", "bột gạo, tôm, giá, thịt heo", 50000, 2, 0, "", "hải sản", "banh-xeo", false);
        const miQuang = await createFood("Mì Quảng gà", viet, "Mì vàng nghệ, nước dùng gà ngọt", "mì, gà, trứng, rau sống", 55000, 1, 1, "", "trứng", "mi-quang-ga");
        const pizza = await createFood("Pizza phô mai", au, "Đế mỏng, phô mai mozzarella kéo sợi", "bột mì, sốt cà chua, phô mai mozzarella", 95000, 2, 0, "", "gluten,sữa", "pizza-pho-mai");
        const burger = await createFood("Burger bò phô mai", au, "Bánh mì burger, bò nướng, phô mai cheddar", "bánh mì, thịt bò, phô mai, xà lách, trứng", 85000, 1, 1, "", "gluten,sữa,trứng", "burger-bo");
        const myKemNam = await createFood("Mỳ Ý sốt kem nấm", au, "Sốt kem béo, nấm đều miếng", "mỳ Ý, kem tươi, nấm, thịt gà", 89000, 1, 0, "", "gluten,sữa", "my-y-sot-kem-nam");
        const saladGa = await createFood("Salad gà nướng", au, "Gà nướng sả, rau trộn giòn", "xà lách, gà nướng, cà chua bi, trứng", 70000, 1, 0, "ít dầu mỡ", "trứng", "salad-ga-nuong");
        const traSua = await createFood("Trà sữa trân châu đường đen", uong, "Trà sữa béo, trân châu giòn", "trà đen, sữa tươi, trân châu đường đen", 45000, 1, 0, "chay", "sữa", "tra-sua-tran-chau");
        const sinhToBo = await createFood("Sinh tố bơ", uong, "Bơ xay sữa, dẻo béo", "bơ, sữa tươi, sữa đặc", 40000, 1, 0, "chay", "sữa", "sinh-to-bo");
        const traChanh = await createFood("Trà chanh giã tay", uong, "Trà chanh chua ngọt, giã tay", "trà, chanh, đường, đá bào", 25000, 1, 0, "chay,ít dầu mỡ", "", "tra-chanh-gia-tay");
        const nuocMia = await createFood("Nước mía lau", uong, "Mía nguyên chất ép tươi", "mía, quất, tắc", 20000, 1, 0, "chay,ít dầu mỡ", "", "nuoc-mia");
        const banhFlan = await createFood("Bánh flan caramel", trangMieng, "Flan mềm, caramel óng ánh", "trứng, sữa tươi, sữa đặc, caramel", 25000, 1, 0, "chay", "sữa,trứng", "banh-flan");
        const rauCauDua = await createFood("Rau câu dừa", trangMieng, "Rau câu trong, vị dừa thơm", "dừa, đường, rau câu", 30000, 2, 0, "chay", "", "rau-cau-dua", false);
        const namXao = await createFood("Nấm xào sả ớt", chay, "Nấm đùi gà xào sả ớt thơm", "nấm đùi gà, sả, ớt, hành lá", 45000, 2, 2, "chay", "", "nam-xao-sa");
        const bunChaChay = await createFood("Bún chả chay", chay, "Chả chay từ đậu hũ, nước chấm chua ngọt", "bún, đậu hũ, nấm mèo, nước mắm chay", 55000, 1, 0, "chay", "gluten,đậu nành", "bun-cha-chay");
        // 5 khuyen mai dang chay. `targetIds` bat buoc cho scope CATEGORY/FOOD.
        // `minOrderTotal` chi ap khi tong don dat ha moc nen tren thuc don chua thay giam.
        // Bat dau tu 90 ngay truoc de don lich sach cung co giam gia nhu luc dat.
        const promoStart = daysAgo(90);
        const promoEnd = new Date(Date.now() + 183 * 24 * 3600 * 1000);
        const promoRows = await tx.insert(promotions).values([
            {
                name: "Cuối tuần mát lạnh", description: "Giảm 20% đồ uống thứ Bảy và Chủ Nhật",
                discountType: "PERCENT", discountValue: "20", scope: "CATEGORY",
                targetIds: [uong.id], daysOfWeek: "SAT,SUN", startsAt: promoStart, endsAt: promoEnd, active: true,
            },
            {
                name: "Món may mắn hôm nay", description: "Giảm 15% cho 3 món đặc biệt mỗi ngày",
                discountType: "PERCENT", discountValue: "15", scope: "FOOD",
                targetIds: [pho.id, traSua.id, comTam.id], startsAt: promoStart, endsAt: promoEnd, active: true,
            },
            {
                name: "Giảm 10k cho đơn từ 100k", description: "Giảm 10.000đ cho đơn từ 100.000đ",
                discountType: "FIXED", discountValue: "10000", scope: "FOOD",
                targetIds: [boLucLac.id, pizza.id, burger.id], minOrderTotal: "100000",
                startsAt: promoStart, endsAt: promoEnd, active: true,
            },
            {
                name: "Ưu đãi buổi trưa", description: "Giảm 10% đồ uống khung 11h đến 13h",
                discountType: "PERCENT", discountValue: "10", scope: "CATEGORY",
                targetIds: [uong.id], startTime: "11:00", endTime: "13:00",
                startsAt: promoStart, endsAt: promoEnd, active: true,
            },
            {
                name: "Ưu đãi thành viên", description: "Giảm 5% cho đơn từ 150.000đ, tối đa 30.000đ",
                discountType: "PERCENT", discountValue: "5", maxDiscount: "30000", minOrderTotal: "150000",
                scope: "GLOBAL", targetIds: [], usageLimit: 200, priority: 1,
                startsAt: promoStart, endsAt: promoEnd, active: true,
            },
        ]).returning();
        // Giam gia tinh bang engine that theo `createdAt` cua don de tong tien, dong mon va
        // bao cao khop nhau; khong chay `priceOrder` vi ham do chan mon da ngung phuc vu.
        const priceLines = (lines, createdAt) => {
            const subtotal = lines.reduce((sum, line) => sum + Number(line.food.price) * line.qty, 0);
            const auto = promoRows.filter((p) => isValid(p, createdAt) && minOrderReached(p, subtotal));
            const rules = { now: createdAt, auto, randomPicks: new Map(), availableFoodIds: [] };
            const priced = lines.map((line) => {
                const unitPrice = Number(line.food.price);
                const promotion = bestFor(unitPrice, {
                    id: line.food.id, categoryId: line.food.categoryId, price: line.food.price,
                    name: line.food.name, available: true,
                }, rules);
                return {
                    ...line, unitPrice, promotion,
                    lineDiscount: promotion ? discountAmount(unitPrice, promotion) * line.qty : 0,
                };
            });
            const discountTotal = priced.reduce((sum, line) => sum + line.lineDiscount, 0);
            return { priced, discountTotal, total: subtotal - discountTotal };
        };
        const L = (food, qty) => ({ food, qty });
        // Danh dau mon tung khach da dung trong don hoan thanh: danh gia chi duoc phep tro vao day.
        const completedFoods = new Set();
        // Dem so don ap moi khuyen mai de ghi `used_count` that thay vi 0.
        const promoUsage = new Map();
        const createOrder = async (user, status, paymentMethod, paymentStatus, address, note, createdAt, lines) => {
            const { priced, discountTotal, total } = priceLines(lines, createdAt);
            const [order] = await tx.insert(orders).values({
                userId: user.id, status, paymentMethod, paymentStatus, total: String(total),
                discountTotal: String(discountTotal), receiverName: user.fullName ?? "",
                phone: user.phone ?? "", address: address ?? "", note, createdAt,
            }).returning();
            await tx.insert(orderItems).values(priced.map((line) => ({
                orderId: order.id, foodId: line.food.id, quantity: line.qty,
                price: String(line.unitPrice), discountAmount: String(line.lineDiscount),
            })));
            // Thanh toan ghi nhan sau 5 phut neu don da PAID.
            await tx.insert(paymentTransactions).values({
                orderId: order.id, method: paymentMethod, amount: String(total),
                status: paymentStatus === "PAID" ? "PAID" : "PENDING",
                paidAt: paymentStatus === "PAID" ? new Date(createdAt.getTime() + 5 * 60 * 1000) : null,
                createdAt,
            });
            const appliedPromotions = new Set(priced.flatMap((line) => (line.promotion ? [line.promotion.id] : [])));
            for (const promotionId of appliedPromotions) {
                promoUsage.set(promotionId, (promoUsage.get(promotionId) ?? 0) + 1);
            }
            if (status === "COMPLETED") {
                for (const line of priced)
                    completedFoods.add(`${user.id}:${line.food.id}`);
            }
            return order;
        };
        // 62 don cua 10 khach. Phan lon nam trong 30 ngay de bieu do bao cao mac dinh co du lieu;
        // vai don 33-75 ngay de demo loc khoang ngay. Don QR PENDING phai moi (< 30 phut) de
        // expiryJob khong tu huy ngay khi server khoi dong.
        const tuanC1 = await createOrder(tuan, "COMPLETED", "QR", "PAID", tuan.address, null, at(2, 19, 10), [L(pho, 2), L(bunCha, 1), L(traDao, 1)]);
        await createOrder(tuan, "COMPLETED", "COD", "PAID", tuan.address, null, at(9, 11, 45), [L(comTam, 1), L(huTieu, 1), L(caPhe, 1)]);
        await createOrder(tuan, "COMPLETED", "QR", "PAID", tuan.address, null, at(17, 19, 40), [L(bunBoHue, 1), L(dauHu, 1), L(cheKhucBach, 1)]);
        await createOrder(tuan, "COMPLETED", "COD", "PAID", tuan.address, null, at(45, 12, 10), [L(boLucLac, 1), L(myY, 1), L(nuocCam, 1)]);
        await createOrder(khang, "COMPLETED", "QR", "PAID", khang.address, null, at(3, 12, 20), [L(myY, 2), L(traDao, 1), L(banhFlan, 1)]);
        await createOrder(khang, "COMPLETED", "COD", "PAID", khang.address, null, at(11, 19, 5), [L(pizza, 1), L(traSua, 1), L(saladGa, 1)]);
        await createOrder(khang, "COMPLETED", "QR", "PAID", khang.address, null, at(21, 18, 30), [L(comGa, 1), L(goiCuon, 1), L(nuocMia, 1)]);
        await createOrder(khang, "COMPLETED", "COD", "PAID", khang.address, null, at(55, 12, 0), [L(miQuang, 1), L(namXao, 1), L(sinhToBo, 1)]);
        const thaoC1 = await createOrder(thao, "COMPLETED", "COD", "PAID", thao.address, null, at(8, 11, 30), [L(comGa, 1), L(goiCuon, 1), L(nuocCam, 1)]);
        await createOrder(thao, "COMPLETED", "QR", "PAID", thao.address, null, at(14, 19, 15), [L(bunChaChay, 1), L(rau, 1), L(traChanh, 1)]);
        await createOrder(thao, "COMPLETED", "COD", "PAID", thao.address, null, at(26, 12, 40), [L(canhChua, 1), L(comTam, 1), L(banhFlan, 1)]);
        await createOrder(thao, "COMPLETED", "QR", "PAID", thao.address, null, at(62, 18, 50), [L(miQuang, 1), L(huTieu, 1), L(caPhe, 1)]);
        const linhC1 = await createOrder(linh, "COMPLETED", "QR", "PAID", linh.address, null, at(2, 18, 45), [L(comTam, 1), L(huTieu, 1)]);
        await createOrder(linh, "COMPLETED", "QR", "PAID", linh.address, null, at(9, 12, 5), [L(saladCaesar, 1), L(saladGa, 1), L(caPhe, 1)]);
        await createOrder(linh, "COMPLETED", "COD", "PAID", linh.address, null, at(16, 19, 20), [L(pizza, 1), L(myKemNam, 1), L(traSua, 1)]);
        await createOrder(linh, "COMPLETED", "QR", "PAID", linh.address, null, at(40, 11, 50), [L(bunBoHue, 1), L(goiCuon, 1), L(cheKhucBach, 1)]);
        const sonC1 = await createOrder(son, "COMPLETED", "COD", "PAID", son.address, null, at(5, 19, 0), [L(lauThai, 1), L(goiCuon, 1)]);
        await createOrder(son, "COMPLETED", "QR", "PAID", son.address, null, at(13, 12, 15), [L(burger, 1), L(nuocCam, 1), L(banhFlan, 1)]);
        await createOrder(son, "COMPLETED", "COD", "PAID", son.address, null, at(24, 18, 20), [L(comGa, 1), L(namXao, 1), L(traChanh, 1)]);
        const trungC1 = await createOrder(trung, "COMPLETED", "QR", "PAID", trung.address, null, at(4, 11, 55), [L(boLucLac, 1), L(sinhToBo, 1)]);
        await createOrder(trung, "COMPLETED", "COD", "PAID", trung.address, null, at(12, 19, 30), [L(pho, 1), L(goiCuon, 1), L(cheKhucBach, 1)]);
        await createOrder(trung, "COMPLETED", "QR", "PAID", trung.address, null, at(22, 12, 35), [L(bunCha, 1), L(rau, 1), L(traDao, 1)]);
        await createOrder(duc, "COMPLETED", "COD", "PAID", duc.address, null, at(6, 18, 10), [L(bunChaChay, 1), L(namXao, 1), L(nuocMia, 1)]);
        await createOrder(duc, "COMPLETED", "QR", "PAID", duc.address, null, at(15, 12, 0), [L(myY, 1), L(saladGa, 1), L(caPhe, 1)]);
        await createOrder(duc, "COMPLETED", "COD", "PAID", duc.address, null, at(28, 19, 45), [L(comTam, 1), L(huTieu, 1), L(banhFlan, 1)]);
        const tungC1 = await createOrder(tung, "COMPLETED", "QR", "PAID", tung.address, null, at(7, 12, 25), [L(bunBoHue, 1), L(traChanh, 1)]);
        await createOrder(tung, "COMPLETED", "COD", "PAID", tung.address, null, at(18, 19, 10), [L(miQuang, 1), L(goiCuon, 1), L(traSua, 1)]);
        await createOrder(tung, "COMPLETED", "QR", "PAID", tung.address, null, at(33, 11, 40), [L(comGa, 1), L(canhChua, 1), L(nuocCam, 1)]);
        const hungvinhC1 = await createOrder(hungvinh, "COMPLETED", "QR", "PAID", hungvinh.address, null, at(1, 19, 25), [L(pizza, 1), L(myKemNam, 1), L(traSua, 2)]);
        await createOrder(hungvinh, "COMPLETED", "COD", "PAID", hungvinh.address, null, at(8, 12, 10), [L(pho, 1), L(goiCuon, 1), L(caPhe, 1)]);
        await createOrder(hungvinh, "COMPLETED", "QR", "PAID", hungvinh.address, null, at(19, 18, 40), [L(boLucLac, 1), L(saladGa, 1), L(cheKhucBach, 1)]);
        await createOrder(hungvinh, "COMPLETED", "COD", "PAID", hungvinh.address, null, at(70, 11, 35), [L(comTam, 1), L(huTieu, 1), L(nuocMia, 1)]);
        const hantrongC1 = await createOrder(hantrong, "COMPLETED", "QR", "PAID", hantrong.address, null, at(2, 12, 30), [L(bunCha, 1), L(namXao, 1), L(traDao, 1)]);
        await createOrder(hantrong, "COMPLETED", "COD", "PAID", hantrong.address, null, at(10, 19, 15), [L(burger, 1), L(nuocCam, 1), L(banhFlan, 1)]);
        await createOrder(hantrong, "COMPLETED", "QR", "PAID", hantrong.address, null, at(23, 11, 45), [L(bunChaChay, 1), L(rau, 1), L(traChanh, 1)]);
        await createOrder(hantrong, "COMPLETED", "COD", "PAID", hantrong.address, null, at(75, 18, 5), [L(miQuang, 1), L(huTieu, 1), L(caPhe, 1)]);
        const tuanPreparing = await createOrder(tuan, "PREPARING", "COD", "UNPAID", tuan.address, "Ít cay, gọi trước 10 phút", hoursAgo(3), [L(bunBoHue, 1), L(dauHu, 2)]);
        const khangPreparing = await createOrder(khang, "PREPARING", "QR", "PAID", khang.address, null, hoursAgo(5), [L(pizza, 1), L(traSua, 1)]);
        const hantrongPreparing = await createOrder(hantrong, "PREPARING", "COD", "UNPAID", hantrong.address, "Giao trước 19h", hoursAgo(2), [L(miQuang, 1), L(goiCuon, 1)]);
        const ducPreparing = await createOrder(duc, "PREPARING", "COD", "UNPAID", duc.address, null, hoursAgo(1), [L(comGa, 1), L(traChanh, 1)]);
        const tuanConfirmed = await createOrder(tuan, "CONFIRMED", "COD", "UNPAID", tuan.address, null, hoursAgo(4), [L(pho, 1), L(traDao, 1)]);
        const khangConfirmed = await createOrder(khang, "CONFIRMED", "QR", "PAID", khang.address, null, hoursAgo(6), [L(comGa, 1), L(nuocCam, 1)]);
        const thaoConfirmed = await createOrder(thao, "CONFIRMED", "COD", "UNPAID", thao.address, null, hoursAgo(7), [L(bunChaChay, 1), L(rau, 1)]);
        const linhConfirmed = await createOrder(linh, "CONFIRMED", "COD", "UNPAID", linh.address, null, hoursAgo(5), [L(comTam, 1), L(banhFlan, 1)]);
        const hungvinhConfirmed = await createOrder(hungvinh, "CONFIRMED", "QR", "PAID", hungvinh.address, null, hoursAgo(9), [L(burger, 1), L(traSua, 1)]);
        // QR PENDING chi tao trong 30 phut gan nhat, neu khong expiryJob se huy ngay khi khoi dong.
        const thaoPending = await createOrder(thao, "PENDING", "QR", "UNPAID", thao.address, null, minutesAgo(25), [L(rau, 1), L(myY, 1)]);
        const linhPending = await createOrder(linh, "PENDING", "COD", "UNPAID", linh.address, "Ít đường", minutesAgo(15), [L(banhFlan, 2), L(traChanh, 1)]);
        const ducPending = await createOrder(duc, "PENDING", "COD", "UNPAID", duc.address, null, hoursAgo(1), [L(bunChaChay, 1), L(namXao, 1)]);
        const sonPending = await createOrder(son, "PENDING", "QR", "UNPAID", son.address, null, minutesAgo(10), [L(burger, 1), L(nuocCam, 1)]);
        const tungPending = await createOrder(tung, "PENDING", "COD", "UNPAID", tung.address, null, hoursAgo(2), [L(pho, 1), L(caPhe, 1)]);
        const hungvinhPending = await createOrder(hungvinh, "PENDING", "COD", "UNPAID", hungvinh.address, null, minutesAgo(30), [L(comTam, 1), L(huTieu, 1)]);
        const hantrongPending = await createOrder(hantrong, "PENDING", "QR", "UNPAID", hantrong.address, null, minutesAgo(8), [L(pizza, 1), L(traSua, 1)]);
        const trungPending = await createOrder(trung, "PENDING", "COD", "UNPAID", trung.address, null, minutesAgo(45), [L(bunCha, 1), L(traDao, 1)]);
        const khangPending = await createOrder(khang, "PENDING", "QR", "UNPAID", khang.address, null, minutesAgo(20), [L(myY, 1), L(sinhToBo, 1)]);
        const tungCancelled = await createOrder(tung, "CANCELLED", "COD", "UNPAID", tung.address, "Khách đổi ý", daysAgo(1), [L(canhChua, 1), L(comGa, 1)]);
        const ducCancelled = await createOrder(duc, "CANCELLED", "COD", "UNPAID", duc.address, "Đặt nhầm số lượng", daysAgo(3), [L(lauThai, 1)]);
        const linhCancelled = await createOrder(linh, "CANCELLED", "QR", "UNPAID", linh.address, "Quá hạn thanh toán", daysAgo(6), [L(boLucLac, 1), L(traSua, 1)]);
        const tuanCancelled = await createOrder(tuan, "CANCELLED", "COD", "UNPAID", tuan.address, "Quán hết nguyên liệu", daysAgo(12), [L(myY, 1)]);
        const khangCancelled = await createOrder(khang, "CANCELLED", "COD", "UNPAID", khang.address, "Khách không nghe máy", daysAgo(20), [L(comTam, 1), L(caPhe, 1)]);
        await createOrder(hungvinh, "CANCELLED", "QR", "UNPAID", hungvinh.address, "Quá hạn thanh toán", daysAgo(4), [L(pizza, 1)]);
        await createOrder(hantrong, "CANCELLED", "COD", "UNPAID", hantrong.address, "Khách đổi ý", daysAgo(16), [L(goiCuon, 1), L(nuocMia, 1)]);
        await createOrder(thao, "CANCELLED", "COD", "UNPAID", thao.address, "Quán hết nguyên liệu", daysAgo(27), [L(banhXeo, 1), L(rauCauDua, 1)]);
        for (const [promotionId, used] of promoUsage) {
            await tx.update(promotions).set({ usedCount: used }).where(eq(promotions.id, promotionId));
        }
        // 60 danh gia, chi cho mon nam trong don COMPLETED cua chinh khach do (luat cua
        // user/review/service.js). Kiem tra ngay tai day de du lieu sai khong lot vao DB.
        const demoReviews = [
            { user: tuan, food: pho, rating: 5, comment: "Nước dùng ngon, đậm đà.", days: 1 },
            { user: tuan, food: bunCha, rating: 4, comment: "Nướng than rất thơm, chấm nước mắm vừa ăn.", days: 1 },
            { user: tuan, food: traDao, rating: 5, comment: "Trà đào thanh mát, đúng vị.", days: 1 },
            { user: tuan, food: comTam, rating: 5, comment: "Sườn nướng mật ong thơm, cơm tấm dẻo.", days: 7 },
            { user: tuan, food: huTieu, rating: 4, comment: "Nước lèo ngọt thanh, ăn kèm nhiều rau.", days: 8 },
            { user: tuan, food: bunBoHue, rating: 5, comment: "Vị cay đậm, sợi bún ngon.", days: 15 },
            { user: tuan, food: dauHu, rating: 4, comment: "Sốt cà chua vừa miệng.", days: 16 },
            { user: tuan, food: myY, rating: 4, comment: "Sốt bò bằm đậm vị, phần vừa đủ.", days: 43 },
            { user: khang, food: myY, rating: 4, comment: "Sốt bò bằm ngon, sợi mỳ dai.", days: 2 },
            { user: khang, food: traDao, rating: 5, comment: "Trà đào thanh mát, không quá ngọt.", days: 2 },
            { user: khang, food: pizza, rating: 5, comment: "Phô mai kéo sợi, đế giòn.", days: 9 },
            { user: khang, food: traSua, rating: 4, comment: "Trân châu dai, trà sữa vừa béo.", days: 9 },
            { user: khang, food: saladGa, rating: 5, comment: "Gà nướng mềm, rau trộn tươi.", days: 10 },
            { user: khang, food: comGa, rating: 4, comment: "Gà chiên giòn, cơm dẻo.", days: 19 },
            { user: khang, food: miQuang, rating: 3, comment: "Nước dùng hơi nhạt so với khẩu vị.", days: 52 },
            { user: thao, food: comGa, rating: 4, comment: "Gà chiên giòn, cơm dẻo.", days: 7 },
            { user: thao, food: goiCuon, rating: 5, comment: "Cuốn tươi, chấm đậu phộng ngon.", days: 7 },
            { user: thao, food: bunChaChay, rating: 4, comment: "Chả chay đậm đà, nước chấm vừa.", days: 12 },
            { user: thao, food: rau, rating: 4, comment: "Rau giòn, thơm mùi tỏi.", days: 13 },
            { user: thao, food: canhChua, rating: 5, comment: "Canh chua đúng vị miền Tây.", days: 24 },
            { user: thao, food: banhFlan, rating: 5, comment: "Flan mềm, caramel thơm.", days: 24 },
            { user: linh, food: comTam, rating: 5, comment: "Sườn nướng thơm, đồ chua giòn.", days: 1 },
            { user: linh, food: huTieu, rating: 4, comment: "Nước lèo ngọt thanh.", days: 1 },
            { user: linh, food: saladCaesar, rating: 3, comment: "Hơi mặn, nên giảm sốt.", days: 7 },
            { user: linh, food: saladGa, rating: 5, comment: "Gà nướng mềm, rau tươi.", days: 8 },
            { user: linh, food: pizza, rating: 5, comment: "Đế mỏng đúng ý, phô mai nhiều.", days: 14 },
            { user: linh, food: myKemNam, rating: 4, comment: "Sốt kem béo nhưng không ngấy.", days: 15 },
            { user: linh, food: traSua, rating: 4, comment: "Trà sữa thơm, ít đá.", days: 15 },
            { user: son, food: goiCuon, rating: 4, comment: "Cuốn chắc, tôm tươi.", days: 4 },
            { user: son, food: burger, rating: 5, comment: "Bò mềm, phô mai tan chảy.", days: 11 },
            { user: son, food: nuocCam, rating: 4, comment: "Cam vắt thật, không pha đường.", days: 11 },
            { user: son, food: comGa, rating: 4, comment: "Phần ăn đầy đặn.", days: 22 },
            { user: son, food: namXao, rating: 3, comment: "Hơi cay với mình, nấm dai vừa.", days: 22 },
            { user: trung, food: boLucLac, rating: 5, comment: "Bò mềm, khoai tây chiên giòn.", days: 3 },
            { user: trung, food: sinhToBo, rating: 4, comment: "Bơ dẻo, ngọt vừa.", days: 3 },
            { user: trung, food: pho, rating: 5, comment: "Nước dùng trong, thơm quế hồi.", days: 10 },
            { user: trung, food: goiCuon, rating: 4, comment: "Tương đậu phộng béo.", days: 11 },
            { user: trung, food: bunCha, rating: 4, comment: "Thịt nướng thơm, ăn kèm rau sống.", days: 20 },
            { user: duc, food: bunChaChay, rating: 4, comment: "Chả chay dai vừa, nước chấm ngon.", days: 5 },
            { user: duc, food: namXao, rating: 4, comment: "Nấm thấm sả ớt, thơm.", days: 5 },
            { user: duc, food: myY, rating: 5, comment: "Sốt bò bằm đậm đà.", days: 13 },
            { user: duc, food: saladGa, rating: 4, comment: "Rau tươi, gà nướng thơm.", days: 13 },
            { user: duc, food: comTam, rating: 5, comment: "Sườn ướp vừa, cơm nóng.", days: 26 },
            { user: tung, food: bunBoHue, rating: 5, comment: "Cay đúng kiểu Huế.", days: 6 },
            { user: tung, food: miQuang, rating: 4, comment: "Mì vàng dai, nước dùng ngọt.", days: 16 },
            { user: tung, food: goiCuon, rating: 5, comment: "Tôm tươi, cuốn đẹp.", days: 16 },
            { user: tung, food: comGa, rating: 4, comment: "Gà giòn, phần ăn vừa.", days: 31 },
            { user: hungvinh, food: pizza, rating: 5, comment: "Phô mai kéo sợi, đế giòn rụm.", days: 0.5 },
            { user: hungvinh, food: myKemNam, rating: 4, comment: "Sốt kem thơm nấm, ăn nóng ngon.", days: 0.5 },
            { user: hungvinh, food: traSua, rating: 5, comment: "Trân châu đường đen đậm vị.", days: 0.4 },
            { user: hungvinh, food: pho, rating: 5, comment: "Phở đậm đà, thịt bò mềm.", days: 7 },
            { user: hungvinh, food: goiCuon, rating: 4, comment: "Gỏi cuốn tươi, chấm đậu phộng ngon.", days: 7 },
            { user: hungvinh, food: boLucLac, rating: 5, comment: "Bò mềm, sốt tiêu thơm.", days: 17 },
            { user: hungvinh, food: comTam, rating: 4, comment: "Sườn nướng vừa lửa.", days: 67 },
            { user: hantrong, food: bunCha, rating: 5, comment: "Bún chả nướng than thơm, nước mắm vừa.", days: 1 },
            { user: hantrong, food: namXao, rating: 4, comment: "Nấm xào sả ớt đưa cơm.", days: 1 },
            { user: hantrong, food: burger, rating: 4, comment: "Bánh mì mềm, bò nướng vừa.", days: 8 },
            { user: hantrong, food: nuocCam, rating: 5, comment: "Cam tươi, uống mát.", days: 8 },
            { user: hantrong, food: bunChaChay, rating: 4, comment: "Món chay dễ ăn, nước chấm thanh.", days: 21 },
            { user: hantrong, food: miQuang, rating: 5, comment: "Mì Quảng thơm nghệ, gà mềm.", days: 72 },
        ];
        const seenReviews = new Set();
        for (const review of demoReviews) {
            const key = `${review.user.id}:${review.food.id}`;
            if (!completedFoods.has(key)) {
                throw new Error(`Danh gia cua user ${review.user.id} cho mon ${review.food.id} khong co don hoan thanh`);
            }
            if (seenReviews.has(key)) {
                throw new Error(`Danh gia trung cap user ${review.user.id} - mon ${review.food.id}`);
            }
            seenReviews.add(key);
        }
        await tx.insert(reviews).values(demoReviews.map((review) => ({
            userId: review.user.id, foodId: review.food.id, rating: review.rating,
            comment: review.comment, createdAt: daysAgo(review.days),
        })));
        // Moi khach 2 dia chi: nha mac dinh va van phong, de checkout co du lua chon.
        const customers = [tuan, khang, thao, linh, son, trung, duc, tung, hungvinh, hantrong];
        const offices = [
            "Tầng 2, 88 Hòa Bình, Ninh Kiều, Cần Thơ",
            "Tầng 4, 15 Nguyễn Văn Cừ, Ninh Kiều, Cần Thơ",
            "Tầng 1, 62 Trần Hưng Đạo, Cái Răng, Cần Thơ",
            "Tầng 3, 27 Lý Tự Trọng, Ninh Kiều, Cần Thơ",
            "Tầng 2, 104 Võ Văn Tần, Ô Môn, Cần Thơ",
            "Tầng 5, 9 Nguyễn Trãi, Thốt Nốt, Cần Thơ",
            "Tầng 2, 41 Mạc Cửu, Ninh Kiều, Cần Thơ",
            "Tầng 3, 73 Trần Hưng Đạo, Ninh Kiều, Cần Thơ",
            "Tầng 4, 150 Nguyễn Văn Linh, Ninh Kiều, Cần Thơ",
            "Tầng 1, 35 Lê Bình, Cái Răng, Cần Thơ",
        ];
        for (const [index, customer] of customers.entries()) {
            await tx.insert(userAddresses).values([
                {
                    userId: customer.id, addressLabel: "Nhà", receiverName: customer.fullName ?? "",
                    phone: customer.phone ?? "", address: customer.address ?? "", isDefault: true,
                },
                {
                    userId: customer.id, addressLabel: "Văn phòng", receiverName: customer.fullName ?? "",
                    phone: customer.phone ?? "", address: offices[index], isDefault: false,
                },
            ]);
        }
        // 30 thong bao gan don; `duchoang` co y de trong vi e2e dung tai khoan nay de tu tao thong bao.
        await tx.insert(notifications).values([
            { userId: tuan.id, orderId: tuanC1.id, content: `Đơn #${tuanC1.id} đã giao thành công. Cảm ơn bạn đã ủng hộ!`, read: true, createdAt: at(2, 20, 5) },
            { userId: tuan.id, orderId: tuanPreparing.id, content: `Đơn #${tuanPreparing.id} đang được vận chuyển.`, read: false, createdAt: hoursAgo(2) },
            { userId: tuan.id, orderId: tuanConfirmed.id, content: `Đơn #${tuanConfirmed.id} đã được xác nhận.`, read: true, createdAt: hoursAgo(4) },
            { userId: tuan.id, orderId: tuanCancelled.id, content: `Đơn #${tuanCancelled.id} đã bị huỷ vì quán hết nguyên liệu.`, read: true, createdAt: daysAgo(11) },
            { userId: khang.id, orderId: khangPreparing.id, content: `Đơn #${khangPreparing.id} đang được vận chuyển.`, read: false, createdAt: hoursAgo(4) },
            { userId: khang.id, orderId: khangConfirmed.id, content: `Đơn #${khangConfirmed.id} đã được xác nhận.`, read: false, createdAt: hoursAgo(6) },
            { userId: khang.id, orderId: khangPending.id, content: `Quán đã nhận đơn #${khangPending.id}, đang chờ xác nhận.`, read: false, createdAt: minutesAgo(20) },
            { userId: khang.id, orderId: khangCancelled.id, content: `Đơn #${khangCancelled.id} đã bị huỷ.`, read: true, createdAt: daysAgo(19) },
            { userId: thao.id, orderId: thaoPending.id, content: `Quán đã nhận đơn #${thaoPending.id}, đang chờ xác nhận.`, read: false, createdAt: minutesAgo(25) },
            { userId: thao.id, orderId: thaoConfirmed.id, content: `Đơn #${thaoConfirmed.id} đã được xác nhận.`, read: true, createdAt: hoursAgo(7) },
            { userId: thao.id, orderId: thaoC1.id, content: `Đơn #${thaoC1.id} đã giao thành công. Cảm ơn bạn đã ủng hộ!`, read: true, createdAt: at(8, 12, 20) },
            { userId: linh.id, orderId: linhPending.id, content: `Quán đã nhận đơn #${linhPending.id}, đang chờ xác nhận.`, read: false, createdAt: minutesAgo(15) },
            { userId: linh.id, orderId: linhConfirmed.id, content: `Đơn #${linhConfirmed.id} đã được xác nhận.`, read: false, createdAt: hoursAgo(5) },
            { userId: linh.id, orderId: linhC1.id, content: `Đơn #${linhC1.id} đã giao thành công. Cảm ơn bạn đã ủng hộ!`, read: true, createdAt: at(2, 19, 30) },
            { userId: linh.id, orderId: linhCancelled.id, content: `Đơn #${linhCancelled.id} đã bị huỷ vì quá hạn thanh toán.`, read: true, createdAt: daysAgo(5) },
            { userId: son.id, orderId: sonPending.id, content: `Quán đã nhận đơn #${sonPending.id}, đang chờ xác nhận.`, read: false, createdAt: minutesAgo(10) },
            { userId: son.id, orderId: sonC1.id, content: `Đơn #${sonC1.id} đã giao thành công. Cảm ơn bạn đã ủng hộ!`, read: true, createdAt: at(5, 19, 50) },
            { userId: trung.id, orderId: trungPending.id, content: `Quán đã nhận đơn #${trungPending.id}, đang chờ xác nhận.`, read: false, createdAt: minutesAgo(45) },
            { userId: trung.id, orderId: trungC1.id, content: `Đơn #${trungC1.id} đã giao thành công. Cảm ơn bạn đã ủng hộ!`, read: true, createdAt: at(4, 12, 30) },
            { userId: duc.id, orderId: ducPreparing.id, content: `Đơn #${ducPreparing.id} đang được vận chuyển.`, read: false, createdAt: hoursAgo(1) },
            { userId: duc.id, orderId: ducPending.id, content: `Quán đã nhận đơn #${ducPending.id}, đang chờ xác nhận.`, read: false, createdAt: hoursAgo(1) },
            { userId: duc.id, orderId: ducCancelled.id, content: `Đơn #${ducCancelled.id} đã bị huỷ theo yêu cầu.`, read: true, createdAt: daysAgo(2) },
            { userId: tung.id, orderId: tungPending.id, content: `Quán đã nhận đơn #${tungPending.id}, đang chờ xác nhận.`, read: false, createdAt: hoursAgo(2) },
            { userId: tung.id, orderId: tungCancelled.id, content: `Đơn #${tungCancelled.id} đã bị huỷ.`, read: true, createdAt: daysAgo(1) },
            { userId: tung.id, orderId: tungC1.id, content: `Đơn #${tungC1.id} đã giao thành công. Cảm ơn bạn đã ủng hộ!`, read: true, createdAt: at(7, 13, 10) },
            { userId: hungvinh.id, orderId: hungvinhPending.id, content: `Quán đã nhận đơn #${hungvinhPending.id}, đang chờ xác nhận.`, read: false, createdAt: minutesAgo(30) },
            { userId: hungvinh.id, orderId: hungvinhConfirmed.id, content: `Đơn #${hungvinhConfirmed.id} đã được xác nhận.`, read: false, createdAt: hoursAgo(9) },
            { userId: hungvinh.id, orderId: hungvinhC1.id, content: `Đơn #${hungvinhC1.id} đã giao thành công. Cảm ơn bạn đã ủng hộ!`, read: true, createdAt: at(1, 20, 10) },
            { userId: hantrong.id, orderId: hantrongPreparing.id, content: `Đơn #${hantrongPreparing.id} đang được vận chuyển.`, read: false, createdAt: hoursAgo(2) },
            { userId: hantrong.id, orderId: hantrongPending.id, content: `Quán đã nhận đơn #${hantrongPending.id}, đang chờ xác nhận.`, read: false, createdAt: minutesAgo(8) },
            { userId: hantrong.id, orderId: hantrongC1.id, content: `Đơn #${hantrongC1.id} đã giao thành công. Cảm ơn bạn đã ủng hộ!`, read: true, createdAt: at(2, 13, 15) },
        ]);
        // Gio hang demo; `tunghoang` co y de trong vi e2e ordering tu quan ly gio cua tai khoan nay.
        await tx.insert(cartItems).values([
            { userId: tuan.id, foodId: pho.id, quantity: 1 },
            { userId: tuan.id, foodId: traDao.id, quantity: 1 },
            { userId: linh.id, foodId: pizza.id, quantity: 1 },
            { userId: linh.id, foodId: banhFlan.id, quantity: 1 },
            { userId: khang.id, foodId: comTam.id, quantity: 1 },
            { userId: khang.id, foodId: caPhe.id, quantity: 2 },
            { userId: thao.id, foodId: goiCuon.id, quantity: 1 },
            { userId: hungvinh.id, foodId: myKemNam.id, quantity: 1 },
            { userId: hungvinh.id, foodId: traSua.id, quantity: 1 },
            { userId: hungvinh.id, foodId: cheKhucBach.id, quantity: 1 },
            { userId: hantrong.id, foodId: bunCha.id, quantity: 1 },
            { userId: hantrong.id, foodId: nuocMia.id, quantity: 1 },
        ]);
        // Lich su chatbot mau cho 2 khach moi; `payload.foods` phai dung id/ten/anh that tu DB.
        const chatFood = (food) => ({
            id: food.id, name: food.name, imageUrl: food.imageUrl, categoryName: food.categoryName,
        });
        const createChatSession = async (user, sessionId, startedAt, turns) => {
            await tx.insert(chatMessages).values(turns.map((turn) => ({
                userId: user.id, sessionId, sender: turn.sender, content: turn.content,
                payload: turn.payload ?? null,
                createdAt: new Date(startedAt.getTime() + turn.minutesAfter * 60 * 1000),
            })));
        };
        await createChatSession(hungvinh, "seed-hungvinh-1", at(3, 20, 15), [
            {
                sender: "USER", content: "Mình muốn ăn món Âu cho 2 người, ngân sách 200k", minutesAfter: 0,
            },
            {
                sender: "BOT", minutesAfter: 1,
                content: "Mình gợi ý pizza phô mai, mỳ Ý sốt kem nấm và salad gà nướng. Tổng khoảng 254.000đ, hơi quá ngân sách nên bạn có thể bỏ salad.",
                payload: {
                    intent: "FOOD", foods: [chatFood(pizza), chatFood(myKemNam), chatFood(saladGa)],
                    quickReplies: ["Món khác", "Gợi ý món chay"],
                },
            },
        ]);
        await createChatSession(hungvinh, "seed-hungvinh-2", at(1, 11, 50), [
            {
                sender: "USER", content: "Quán mở cửa mấy giờ?", minutesAfter: 0,
            },
            {
                sender: "BOT", minutesAfter: 1,
                content: "Quán mở cửa từ 8:00 đến 22:00 mỗi ngày, nhận đơn giao hàng đến 21:30.",
                payload: {
                    intent: "RESTAURANT_INFO",
                    citations: [{ sourceName: "Giờ mở cửa", snippet: "Quán phục vụ từ 8:00 đến 22:00 hằng ngày." }],
                    quickReplies: ["Gợi ý món cho 2 người", "Cách đặt món thế nào?"],
                },
            },
        ]);
        await createChatSession(hungvinh, "seed-hungvinh-3", at(1, 19, 20), [
            {
                sender: "USER", content: "Gợi ý đồ uống ít ngọt", minutesAfter: 0,
            },
            {
                sender: "BOT", minutesAfter: 1,
                content: "Bạn thử trà đào cam sả hoặc trà chanh giã tay, cả hai đều ít ngọt và dễ uống.",
                payload: {
                    intent: "FOOD", foods: [chatFood(traDao), chatFood(traChanh)],
                    quickReplies: ["Món khác", "Đổi món khác"],
                },
            },
        ]);
        await createChatSession(hantrong, "seed-hantrong-1", at(2, 12, 5), [
            {
                sender: "USER", content: "Cho mình món chay cho 2 người", minutesAfter: 0,
            },
            {
                sender: "BOT", minutesAfter: 1,
                content: "Mình gợi ý bún chả chay, rau muống xào tỏi và nấm xào sả ớt. Cả ba món đều không dùng thịt.",
                payload: {
                    intent: "FOOD", foods: [chatFood(bunChaChay), chatFood(rau), chatFood(namXao)],
                    quickReplies: ["Món khác", "Gợi ý món cho 2 người"],
                },
            },
        ]);
        // Cai dat chatbot: chi luu max_suggestions; model/embedding doc tu bien moi truong.
        await tx.insert(aiSetting).values([
            { settingKey: "max_suggestions", settingValue: "5" },
        ]);
    });
    console.log("Seed du lieu demo thanh cong.");
}
main()
    .catch((error) => {
    console.error("Seed that bai:", error);
    process.exitCode = 1;
})
    .finally(() => pool.end());
