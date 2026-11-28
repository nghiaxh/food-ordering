export function apiErrorMessage(error) {
    const value = error;
    return value?.response?.data?.message ?? value?.data?.message;
}
