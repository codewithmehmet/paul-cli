import fs from 'fs/promises';
import {
	getGitStatus,
	getGitDiff,
	getGitInfo,
	formatGitStatus,
	getGitCommitChanges,
	getGitCommitDiff,
	getCommitsSince,
	getCommitMessage,
	getAllChangesSince,
} from '../core/git.js';
import {copyToClipboard} from '../utils/clipboard.js';
import {generateOutputFilename} from '../utils/output.js';

export async function executeDiffDirect(flags = {}) {
	try {
		console.log('Getting git changes...');

		const commit = flags._?.[0];
		const {branch} = getGitInfo();

		let output = [];
		output.push('# Git Changes');
		output.push('');
		output.push('## 📊 Information');
		output.push(`- 🌿 Branch: ${branch}`);

		// Mode --since : tous les changements depuis un commit
		if (commit && flags.since) {
			output.push(`- 📝 Since commit: ${commit}`);
			output.push('');

			console.log(`Getting all changes since ${commit}...`);

			// Obtenir tous les commits depuis le commit donné
			const commitsSince = getCommitsSince(commit);

			// Afficher les changements de chaque commit intermédiaire
			if (commitsSince.length > 0) {
				output.push(`## 📦 Commits since ${commit.substring(0, 7)}`);
				output.push('');

				for (const commitHash of commitsSince) {
					const commitChanges = getGitCommitChanges(commitHash);
					const commitMessage = getCommitMessage(commitHash);

					output.push(
						`### Commit ${commitHash.substring(0, 7)}: ${commitMessage}`,
					);

					for (const change of commitChanges) {
						output.push(
							`#### ${formatGitStatus(change.status)} \`${change.file}\``,
						);
						const diff = getGitCommitDiff(change.file, commitHash);
						if (diff && diff.trim()) {
							output.push('```diff');
							output.push(diff.trim());
							output.push('```');
							output.push('');
						}
					}
				}
			}

			// Obtenir et afficher les changements locaux
			const currentChanges = getGitStatus();
			if (currentChanges.length > 0) {
				output.push('## 💻 Current uncommitted changes');
				output.push('');

				const staged = currentChanges.filter(
					c => c.type === 'staged' || c.type === 'both',
				);
				const unstaged = currentChanges.filter(
					c => c.type === 'unstaged' || c.type === 'both',
				);

				if (staged.length > 0) {
					output.push('### Staged');
					for (const change of staged) {
						output.push(
							`#### ${formatGitStatus(change.status)} \`${change.file}\``,
						);
						const diff = getGitDiff(change.file, true);
						if (diff && diff.trim()) {
							output.push('```diff');
							output.push(diff.trim());
							output.push('```');
							output.push('');
						}
					}
				}

				if (unstaged.length > 0) {
					output.push('### Unstaged');
					for (const change of unstaged) {
						output.push(
							`#### ${formatGitStatus(change.status)} \`${change.file}\``,
						);
						const diff = getGitDiff(change.file, false);
						if (diff && diff.trim()) {
							output.push('```diff');
							output.push(diff.trim());
							output.push('```');
							output.push('');
						}
					}
				}
			}
		} else if (commit) {
			// Mode commit simple : changements d'un commit spécifique
			const changes = getGitCommitChanges(commit);
			if (changes.length === 0) {
				console.log(`No changes found in commit ${commit}`);
				process.exit(0);
			}

			output.push(`- 📝 Commit: ${commit}`);
			output.push('');

			console.log(`Analyzing commit ${commit}...`);

			output.push('## 📦 Commit Changes');
			for (const change of changes) {
				output.push(`### ${formatGitStatus(change.status)} \`${change.file}\``);
				const diff = getGitCommitDiff(change.file, commit);
				if (diff && diff.trim()) {
					output.push('```diff');
					output.push(diff.trim());
					output.push('```');
					output.push('');
				}
			}
		} else {
			// Mode normal : changements actuels
			output.push('');

			const changes = getGitStatus();
			if (changes.length === 0) {
				console.log('No changes detected');
				process.exit(0);
			}

			// Filtrer selon les flags
			let filteredChanges = changes;
			if (!flags.all) {
				if (flags.staged) {
					filteredChanges = changes.filter(
						c => c.type === 'staged' || c.type === 'both',
					);
				} else if (flags.unstaged) {
					filteredChanges = changes.filter(
						c => c.type === 'unstaged' || c.type === 'both',
					);
				} else {
					// Par défaut : staged only
					filteredChanges = changes.filter(
						c => c.type === 'staged' || c.type === 'both',
					);
				}
			}

			if (flags.all) {
				// Mode --all : afficher staged ET unstaged séparément
				const staged = filteredChanges.filter(
					c => c.type === 'staged' || c.type === 'both',
				);
				const unstaged = filteredChanges.filter(
					c => c.type === 'unstaged' || c.type === 'both',
				);

				if (staged.length > 0) {
					output.push('## 📦 Staged Changes');
					for (const change of staged) {
						output.push(
							`### ${formatGitStatus(change.status)} \`${change.file}\``,
						);
						const diff = getGitDiff(change.file, true);
						if (diff && diff.trim()) {
							output.push('```diff');
							output.push(diff.trim());
							output.push('```');
							output.push('');
						}
					}
				}

				if (unstaged.length > 0) {
					output.push('## 💻 Unstaged Changes');
					for (const change of unstaged) {
						output.push(
							`### ${formatGitStatus(change.status)} \`${change.file}\``,
						);
						const diff = getGitDiff(change.file, false);
						if (diff && diff.trim()) {
							output.push('```diff');
							output.push(diff.trim());
							output.push('```');
							output.push('');
						}
					}
				}
			} else if (flags.unstaged) {
				output.push('## 💻 Unstaged Changes');
				for (const change of filteredChanges) {
					output.push(
						`### ${formatGitStatus(change.status)} \`${change.file}\``,
					);
					const diff = getGitDiff(change.file, false);
					if (diff && diff.trim()) {
						output.push('```diff');
						output.push(diff.trim());
						output.push('```');
						output.push('');
					}
				}
			} else {
				output.push('## 📦 Staged Changes');
				for (const change of filteredChanges) {
					output.push(
						`### ${formatGitStatus(change.status)} \`${change.file}\``,
					);
					const diff = getGitDiff(change.file, true);
					if (diff && diff.trim()) {
						output.push('```diff');
						output.push(diff.trim());
						output.push('```');
						output.push('');
					}
				}
			}
		}

		const content = output.join('\n');

		// Handle output based on flags
		let saved = false;

		if (flags.output !== undefined) {
			const filename = flags.output || generateOutputFilename('diff');
			await fs.writeFile(filename, content, 'utf8');
			const changeCount =
				commit && flags.since
					? `multiple commits + local changes`
					: commit
					? `commit ${commit.substring(0, 7)}`
					: `${getGitStatus().length} changes`;
			console.log(`✅ Saved to ${filename} (${changeCount})`);
			saved = true;
		}

		if (flags.copy !== false && !saved) {
			const success = await copyToClipboard(content);
			if (success) {
				const changeCount =
					commit && flags.since
						? `changes since ${commit.substring(0, 7)}`
						: commit
						? `commit ${commit.substring(0, 7)}`
						: `${getGitStatus().length} changes`;
				console.log(`✅ Copied to clipboard (${changeCount})`);
			} else {
				console.log('❌ Failed to copy to clipboard');
				console.log('\nOutput:\n');
				console.log(content);
			}
		}

		if (flags.output !== undefined && flags.copy === true) {
			const success = await copyToClipboard(content);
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
