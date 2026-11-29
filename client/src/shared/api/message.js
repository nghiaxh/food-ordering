import { createDiscreteApi } from 'naive-ui';
// createDiscreteApi cho dung toast/dialog ca ngoai setup(), khong can provider boc.
export const { message, dialog } = createDiscreteApi(['message', 'dialog'], {
    // Gioi hang doi de bam nhanh khong chen man hinh; naive-ui bo toast cu nhat khi qua 3.
    messageProviderProps: { max: 3 },
});
