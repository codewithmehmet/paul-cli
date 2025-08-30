import fs from 'fs/promises';
import {Scanner} from '../core/scanner.js';
import {generateOutput, generateOutputFilename} from '../utils/output.js';
import {copyToClipboard} from '../utils/clipboard.js';

export async function executeLsDirect(flags = {}) {
	try {
		console.log('Scanning files...');

		const scanner = new Scanner({
			path: process.cwd(),
			includeContent: flags.content !== false,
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

		// Calculate total lines
		let totalLines = 0;
		const countLines = items => {
			for (const item of items) {
				if (item.type === 'file' && item.lines) {
					totalLines += item.lines;
				}
				if (item.children) {
					countLines(item.children);
				}
			}
		};
		countLines(items);

		// Generate output
		const output = await generateOutput({
			selectedFiles,
			includeContent: flags.content !== false,
			includeTree: flags.tree !== false,
			allFiles: flags.tree !== false ? items : null,
		});

		// Handle output based on flags
		let saved = false;

		// Save to file if --output specified
		if (flags.output !== undefined) {
			// If -o without value, generate filename
			const filename = flags.output || generateOutputFilename();
			await fs.writeFile(filename, output, 'utf8');
			console.log(
				`✅ Saved to ${filename} (${selectedFiles.length} files, ${totalLines} lines)`,
			);
			saved = true;
		}

		// Copy to clipboard if --copy (default) or not explicitly disabled
		if (flags.copy !== false && !saved) {
			const success = await copyToClipboard(output);
			if (success) {
				console.log(
					`✅ Copied to clipboard (${selectedFiles.length} files, ${totalLines} lines)`,
				);
			} else {
				console.log('❌ Failed to copy to clipboard');
				console.log('\nOutput:\n');
				console.log(output);
			}
		}

		// If both --output and --copy, do both
		if (flags.output !== undefined && flags.copy === true) {
			const success = await copyToClipboard(output);
			if (success) {
				console.log(`✅ Also copied to clipboard`);
			}
		}
	} catch (error) {
		console.error('Error:', error.message);
		process.exit(1);
	}

	process.exit(0);
}
