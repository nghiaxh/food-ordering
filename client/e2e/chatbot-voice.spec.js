import { expect, test } from '@playwright/test';
import { mockChatbotAvailable, openChatPanel, signIn } from './support/chatbot';
/** Chromium headless khong co micro that: thay bang mot SpeechRecognition gia de kiem tra luong noi dung. */
test('Voice input inserts the transcript into the composer', async ({ page }) => {
    await mockChatbotAvailable(page);
    await page.addInitScript(() => {
        class FakeRecognition {
            start() {
                // Phat nhiu ket qua tam de kiem tra chu hien dan truoc khi co transcript cuoi.
                const emit = (text, isFinal) => this.onresult?.({ results: [[{ transcript: text, isFinal }]] });
                window.setTimeout(() => emit('gợi', false), 400);
                window.setTimeout(() => emit('gợi ý', false), 900);
                window.setTimeout(() => emit('gợi ý món chay', true), 1400);
                window.setTimeout(() => this.onend?.(), 1500);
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
    const status = page.getByTestId('chat-voice-status');
    const preview = page.getByTestId('chat-voice-preview');
    const input = page.getByLabel('Nhập câu hỏi cho chatbot');
    await expect(status).toContainText('Đang nghe');
    await expect(mic).toHaveAttribute('aria-pressed', 'true');
    await expect(status.getByRole('button', { name: 'Dừng' })).toBeVisible();
    await expect(preview).toHaveText('gợi', { timeout: 5000 });
    await expect(preview).toHaveText('gợi ý', { timeout: 5000 });
    // Chu tam chi hien o preview; o nhap van giu nguyen cho den khi ket thuc phien nghe.
    await expect(input).toHaveValue('');
    await expect(input).toHaveValue('gợi ý món chay', { timeout: 10_000 });
    await expect(preview).toHaveCount(0);
    await expect(status).toContainText('Đã chuyển giọng nói thành văn bản');
});
