import {
	getGitStatus,
	getGitDiff,
	getGitInfo,
	formatGitStatus,
} from '../core/git.js';
import {copyToClipboard} from '../utils/clipboard.js';

export async function executeDiffDirect() {
	try {
		console.log('Getting git changes...');

		// Get git info
		const {branch} = getGitInfo();
		const changes = getGitStatus();

		if (changes.length === 0) {
			console.log('No changes detected');
			process.exit(0);
		}

		// Filtrer selon les flags
		let filteredChanges = changes;
		if (flags.staged) {
			filteredChanges = changes.filter(
				c => c.type === 'staged' || c.type === 'both',
			);
		} else if (flags.unstaged) {
			filteredChanges = changes.filter(
				c => c.type === 'unstaged' || c.type === 'both',
			);
		}

		const output = [];
		output.push('# Git Changes');
		output.push('');
		output.push('## 📊 Information');
		output.push(`- 🌿 Branch: ${branch}`);
		output.push('');

		// Group changes
		const staged = filteredChanges.filter(
			c => c.type === 'staged' || c.type === 'both',
		);
		const unstaged = filteredChanges.filter(
			c => c.type === 'unstaged' || c.type === 'both',
		);

		// Add staged changes
		if (staged.length > 0) {
			output.push('## 📦 Staged Changes');
			for (const change of staged) {
				output.push(`### ${formatGitStatus(change.status)} \`${change.file}\``);
				const diff = getGitDiff(change.file, true);
				if (diff && diff.trim()) {
					output.push('```diff');
					output.push(diff.trim());
					output.push('```');
					output.push('');
				}
			}
		}

		// Add unstaged changes
		if (unstaged.length > 0) {
			output.push('## 💻 Unstaged Changes');
			for (const change of unstaged) {
				output.push(`### ${formatGitStatus(change.status)} \`${change.file}\``);
				const diff = getGitDiff(change.file, false);
				if (diff && diff.trim()) {
					output.push('```diff');
					output.push(diff.trim());
					output.push('```');
					output.push('');
				}
			}
		}

		const content = output.join('\n');

		// Copy to clipboard
		const success = await copyToClipboard(content);

		if (success) {
			console.log(`✅ Copied to clipboard (${changes.length} changes)`);
		} else {
			console.log('❌ Failed to copy to clipboard');
			console.log('\nOutput:\n');
			console.log(content);
		}
	} catch (error) {
		console.error('Error:', error.message);
		process.exit(1);
	}

	process.exit(0);
}
