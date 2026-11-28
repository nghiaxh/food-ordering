const TITLE_MAX = 60;
/** Cat tieu de de danh sach phien khong vo layout; phien chi co loi chao co tieu de mac dinh. */
export const sessionTitle = (content) => {
    const text = (content ?? "").replaceAll(/\s+/g, " ").trim();
    if (!text)
        return "Hội thoại mới";
    return text.length <= TITLE_MAX ? text : `${text.slice(0, TITLE_MAX).trim()}...`;
};
