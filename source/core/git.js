import {execSync} from 'child_process';
import path from 'path';
import fs from 'fs';

const GIT_STATUS = {
	NEW: '🆕 New file',
	MODIFIED: '📝 Modified',
	DELETED: '🗑️ Deleted',
	RENAMED: '📋 Renamed',
	UNTRACKED: '❓ Untracked',
};

const STATUS_MAP = {
	A: GIT_STATUS.NEW,
	M: GIT_STATUS.MODIFIED,
	D: GIT_STATUS.DELETED,
	R: GIT_STATUS.RENAMED,
	'??': GIT_STATUS.UNTRACKED,
};

function sanitizePath(filePath) {
	return path.resolve(filePath).replace(/\\/g, '/');
}

function executeGitCommand(command) {
	try {
		return execSync(command, {stdio: ['pipe', 'pipe', 'pipe']}).toString();
	} catch (error) {
		throw new Error(`Git command failed: ${error.message}`);
	}
}

export function getGitStatus() {
	try {
		const output = executeGitCommand('git status --porcelain -u');
		const changes = [];

		for (const line of output.split('\n')) {
			if (!line) continue;

			const [staged, workspace] = [line[0], line[1]];
			const file = line.slice(3);

			if (staged !== ' ' && staged !== '?') {
				changes.push({
					file,
					status: staged,
					type: workspace !== ' ' ? 'both' : 'staged',
				});
			}

			if ((workspace !== ' ' && staged === ' ') || staged === '?') {
				changes.push({
					file,
					status: workspace === ' ' ? staged : workspace,
					type: 'unstaged',
				});
			}
		}

		return changes;
	} catch (error) {
		console.error('Error getting git status:', error);
		return [];
	}
}

export function getGitDiff(file, staged) {
	const sanitizedFile = sanitizePath(file);

	try {
		const command = staged
			? `git diff --cached --unified=3 -- "${sanitizedFile}"`
			: `git diff --unified=3 -- "${sanitizedFile}"`;

		const diffOutput = executeGitCommand(command);

		if (!diffOutput.trim()) {
			// Try to get content for new files
			if (staged) {
				const content = executeGitCommand(`git show :${file}`);
				return content
					.split('\n')
					.map(line => `+${line}`)
					.join('\n');
			}
			const content = fs.readFileSync(file, 'utf8');
			return content
				.split('\n')
				.map(line => `+${line}`)
				.join('\n');
		}

		return formatDiffOutput(diffOutput);
	} catch (error) {
		console.error('Error getting git diff:', error);
		return '[No differences or file not found]';
	}
}

function formatDiffOutput(diff) {
	return diff
		.split('\n')
		.filter(
			line =>
				line.startsWith('+') || line.startsWith('-') || line.startsWith('@'),
		)
		.map(line => {
			if (line.startsWith('@@ ')) {
				const match = line.match(/@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@/);
				return match ? `\n📍 Line ${match[2]}:` : line;
			}
			return line;
		})
		.join('\n');
}

export function getGitInfo() {
	try {
		const branch = executeGitCommand('git rev-parse --abbrev-ref HEAD').trim();
		return {
			branch,
			hasChanges: getGitStatus().length > 0,
		};
	} catch (error) {
		throw new Error('Unable to get git information');
	}
}

export function formatGitStatus(status) {
	return STATUS_MAP[status] || `❓ Status ${status}`;
}
