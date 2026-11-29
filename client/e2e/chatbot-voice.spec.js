import { expect, test } from '@playwright/test';
import { openChatPanel, signIn, SKIP_REASON, chatbotAvailable } from './support/chatbot';
/** Chromium headless khong co micro that: thay bang mot SpeechRecognition gia de kiem tra luong noi dung. */
test('Voice input inserts the transcript into the composer', async ({ page, request }) => {
    test.skip(!(await chatbotAvailable(request)), SKIP_REASON);
    await page.addInitScript(() => {
        class FakeRecognition {
            start() {
                this.onresult?.({ results: [[{ transcript: 'gợi ý món chay' }]] });
                this.onend?.();
            }
            stop() {
                this.onend?.();
            }
        }
        // Chromium headless co san SpeechRecognition: thay ca hai de component khong dung ban native.
        window.SpeechRecognition = FakeRecognition;
        window.webkitSpeechRecognition = FakeRecognition;
    });
    await signIn(page);
    await openChatPanel(page);
    const mic = page.getByTestId('chat-voice-button');
    await expect(mic).toBeEnabled();
    await mic.click();
    await expect(page.getByLabel('Nhập câu hỏi cho chatbot')).toHaveValue('gợi ý món chay');
});
