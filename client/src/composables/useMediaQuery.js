import { onUnmounted, ref } from 'vue';
export default function useMediaQuery(query) {
    const media = window.matchMedia(query);
    const matches = ref(media.matches);
    const onChange = (event) => {
        matches.value = event.matches;
    };
    media.addEventListener('change', onChange);
    onUnmounted(() => media.removeEventListener('change', onChange));
    return matches;
}
