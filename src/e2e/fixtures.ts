import path from 'node:path';
import { type BrowserContext, test as base, chromium, webkit } from '@playwright/test';

export const test = base.extend<{
	context: BrowserContext;
	extensionId: string;
}>({
	context: async ({ browserName }, use) => {
		let context: BrowserContext;
		if (browserName === 'chromium') {
			const pathToExtension = path.resolve('.output/chrome-mv3');
			context = await chromium.launchPersistentContext('', {
				headless: false,
				args: [
					`--disable-extensions-except=${pathToExtension}`,
					`--load-extension=${pathToExtension}`,
				],
			});
		} else if (browserName === 'webkit') {
			context = await webkit.launchPersistentContext('', {
				headless: false,
			});
		} else {
			throw new Error(`Unsupported browser: ${browserName}`);
		}

		await use(context);
		await context.close();
	},
	extensionId: async ({ context, browserName }, use) => {
		if (browserName === 'webkit') {
			// WebKit doesn't easily support loading unpacked extensions in headless/playwright directly the same way Chromium does.
			// For testing WebKit compatibility, we primarily test that the extension's code can run in a WebKit environment,
			// or we skip extension-specific testing if it requires full background page access.
			await use('dummy-extension-id-for-webkit');
			return;
		}

		const pathToExtension = path.resolve('.output/chrome-mv3');
		let background: { url(): string };
		if (pathToExtension.endsWith('-mv3')) {
			[background] = context.serviceWorkers();
			if (!background) {
				background = await context.waitForEvent('serviceworker');
			}
		} else {
			[background] = context.backgroundPages();
			if (!background) {
				background = await context.waitForEvent('backgroundpage');
			}
		}

		const extensionId = background.url().split('/')[2];
		await use(extensionId);
	},
});
export const expect = test.expect;
