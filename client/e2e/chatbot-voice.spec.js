import { expect, test } from '@playwright/test';
import { mockChatbotAvailable, openChatPanel, signIn } from './support/chatbot';
/** Chromium headless khong co micro that: thay bang mot SpeechRecognition gia, dieu khien truc tiep tranh flaky do timer. */
test('Voice input inserts the transcript into the composer', async ({ page }) => {
    await mockChatbotAvailable(page);
    await page.addInitScript(() => {
        class FakeRecognition {
            start() {
                window.__voice = this;
            }
            stop() {
                this.onend?.();
            }
        }
        window.SpeechRecognition = FakeRecognition;
        window.webkitSpeechRecognition = FakeRecognition;
        window.__emitVoice = (text, isFinal) => window.__voice?.onresult?.({ results: [[{ transcript: text, isFinal }]] });
        window.__endVoice = () => window.__voice?.onend?.();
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
    await page.evaluate(() => window.__emitVoice('gợi', false));
    await expect(preview).toHaveText('gợi');
    await page.evaluate(() => window.__emitVoice('gợi ý', false));
    await expect(preview).toHaveText('gợi ý');
    // Chu tam chi hien o preview; o nhap van giu nguyen cho den khi ket thuc phien nghe.
    await expect(input).toHaveValue('');
    await page.evaluate(() => window.__emitVoice('gợi ý món chay', true));
    await page.evaluate(() => window.__endVoice());
    await expect(input).toHaveValue('gợi ý món chay');
    await expect(preview).toHaveCount(0);
    await expect(status).toContainText('Đã chuyển giọng nói thành văn bản');
});
