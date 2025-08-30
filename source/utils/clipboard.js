import clipboardy from 'clipboardy';

export async function copyToClipboard(content) {
	try {
		await clipboardy.write(content);
		return true;
	} catch (error) {
		console.error('Clipboard error:', error.message);
		return false;
	}
}
