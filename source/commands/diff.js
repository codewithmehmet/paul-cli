import fs from 'fs/promises';
import {
	getGitStatus,
	getGitDiff,
	getGitInfo,
	getGitCommitChanges,
	getGitCommitDiff,
	getCommitsSince,
	getCommitMessage,
} from '../core/git.js';
import {copyToClipboard} from '../utils/clipboard.js';
import {generateOutputFilename} from '../utils/output.js';
import {
	generateDiffHeader,
	generateSingleChangeWithDiff,
	generateCommitChange,
	generateCurrentChange,
} from '../utils/diffOutput.js';

export async function executeDiffDirect(flags = {}) {
	try {
		console.log('Getting git changes...');

		const commit = flags._?.[0];
		const {branch} = getGitInfo();

		let output = [];

		// Mode --since : tous les changements depuis un commit
		if (commit && flags.since) {
			output.push(...generateDiffHeader(branch, {mode: 'since', commit}));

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
						output.push(...generateCommitChange(change, commitHash));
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
						output.push(...generateCurrentChange(change, true));
					}
				}

				if (unstaged.length > 0) {
					output.push('### Unstaged');
					for (const change of unstaged) {
						output.push(...generateCurrentChange(change, false));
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

			output.push(...generateDiffHeader(branch, {mode: 'single', commit}));

			console.log(`Analyzing commit ${commit}...`);

			output.push('## 📦 Commit Changes');
			for (const change of changes) {
				const diff = getGitCommitDiff(change.file, commit);
				output.push(...generateSingleChangeWithDiff(change, diff));
			}
		} else {
			// Mode normal : changements actuels
			output.push(...generateDiffHeader(branch));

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
						const diff = getGitDiff(change.file, true);
						output.push(...generateSingleChangeWithDiff(change, diff));
					}
				}

				if (unstaged.length > 0) {
					output.push('## 💻 Unstaged Changes');
					for (const change of unstaged) {
						const diff = getGitDiff(change.file, false);
						output.push(...generateSingleChangeWithDiff(change, diff));
					}
				}
			} else if (flags.unstaged) {
				output.push('## 💻 Unstaged Changes');
				for (const change of filteredChanges) {
					const diff = getGitDiff(change.file, false);
					output.push(...generateSingleChangeWithDiff(change, diff));
				}
			} else {
				output.push('## 📦 Staged Changes');
				for (const change of filteredChanges) {
					const diff = getGitDiff(change.file, true);
					output.push(...generateSingleChangeWithDiff(change, diff));
				}
			}
		}

		const content = output.join('\n');

		// Handle output based on flags
		let saved = false;

		if (flags.output !== undefined) {
			const filename = flags.output || generateOutputFilename('diff');
			await fs.writeFile(filename, content, 'utf8');

			let changeCount;
			if (commit && flags.since) {
				changeCount = `multiple commits + local changes`;
			} else if (commit) {
				changeCount = `commit ${commit.substring(0, 7)}`;
			} else {
				// Compter selon ce qui a été exporté
				const allChanges = getGitStatus();
				let exportedCount = 0;

				if (flags.all) {
					exportedCount = allChanges.length;
				} else if (flags.unstaged) {
					exportedCount = allChanges.filter(
						c => c.type === 'unstaged' || c.type === 'both',
					).length;
				} else {
					// Par défaut ou --staged
					exportedCount = allChanges.filter(
						c => c.type === 'staged' || c.type === 'both',
					).length;
				}
				changeCount = `${exportedCount} change${
					exportedCount !== 1 ? 's' : ''
				}`;
			}
			console.log(`✅ Saved to ${filename} (${changeCount})`);
			saved = true;
		}

		if (flags.copy !== false && !saved) {
			const success = await copyToClipboard(content);
			if (success) {
				// Compter les changements réellement exportés
				let changeCount;
				if (commit && flags.since) {
					changeCount = `changes since ${commit.substring(0, 7)}`;
				} else if (commit) {
					changeCount = `commit ${commit.substring(0, 7)}`;
				} else {
					// Compter selon ce qui a été exporté
					const allChanges = getGitStatus();
					let exportedCount = 0;

					if (flags.all) {
						exportedCount = allChanges.length;
					} else if (flags.unstaged) {
						exportedCount = allChanges.filter(
							c => c.type === 'unstaged' || c.type === 'both',
						).length;
					} else {
						// Par défaut ou --staged : seulement les staged
						exportedCount = allChanges.filter(
							c => c.type === 'staged' || c.type === 'both',
						).length;
					}
					changeCount = `${exportedCount} change${
						exportedCount !== 1 ? 's' : ''
					}`;
				}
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
