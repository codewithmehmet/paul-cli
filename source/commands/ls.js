import {Scanner} from '../core/scanner.js';
import {generateOutput} from '../utils/output.js';
import {copyToClipboard} from '../utils/clipboard.js';

export async function executeLsDirect() {
	try {
		console.log('Scanning files...');

		// Scan with content
		const scanner = new Scanner({
			path: process.cwd(),
			includeContent: true,
			maxContentSize: 1000,
		});

		const items = await scanner.scan();

		// Get all file paths (not directories)
		const selectedFiles = [];
		const collectFiles = items => {
			for (const item of items) {
				if (item.type === 'file') {
					selectedFiles.push(item.path);
				}
				if (item.children) {
					collectFiles(item.children);
				}
			}
		};
		collectFiles(items);

		// Generate output with full tree by default
		const output = await generateOutput({
			selectedFiles,
			includeContent: true,
			includeTree: true,
			allFiles: items, // Passer les items pour l'arbre avec marqueurs
		});

		// Copy to clipboard
		const success = await copyToClipboard(output);

		if (success) {
			console.log(`✅ Copied to clipboard (${selectedFiles.length} files)`);
		} else {
			console.log('❌ Failed to copy to clipboard');
			console.log('\nOutput:\n');
			console.log(output);
		}
	} catch (error) {
		console.error('Error:', error.message);
		process.exit(1);
	}

	process.exit(0);
}
