import React, {useState, useEffect, useCallback} from 'react';
import {Box, Text} from 'ink';
import {useInput} from 'ink';
import TextInput from 'ink-text-input';
import {execSync} from 'child_process';
import {
	getGitStatus,
	getGitDiff,
	getGitInfo,
	formatGitStatus,
	getGitCommitChanges,
	getGitCommitDiff,
	getCommitsSince,
	getCommitMessage,
} from '../core/git.js';
import {generateOutputFilename} from '../utils/output.js';
import {copyToClipboard} from '../utils/clipboard.js';
import fs from 'fs/promises';

export default function DiffInteractive({onBack}) {
	const [mode, setMode] = useState('choose'); // 'choose', 'commit-input', 'select', 'export'
	const [diffMode, setDiffMode] = useState('current'); // 'current', 'commit', 'since'
	const [commitHash, setCommitHash] = useState('');
	const [choicePointer, setChoicePointer] = useState(0);
	const [changes, setChanges] = useState([]);
	const [selectedChanges, setSelectedChanges] = useState(new Set());
	const [isLoading, setIsLoading] = useState(false);
	const [pointer, setPointer] = useState(0);
	const [message, setMessage] = useState('');
	const [exportOption, setExportOption] = useState(0);
	const [showStaged, setShowStaged] = useState(true);
	const [showUnstaged, setShowUnstaged] = useState(true);
	const [fileNameInput, setFileNameInput] = useState('');
	const [isTypingFileName, setIsTypingFileName] = useState(false);
	const [commitInfo, setCommitInfo] = useState(null);
	const [recentCommits, setRecentCommits] = useState([]);
	const [commitPointer, setCommitPointer] = useState(0);
	const [showCommitList, setShowCommitList] = useState(true);

	const loadRecentCommits = () => {
		try {
			const output = execSync('git log --oneline -n 20', {
				stdio: ['pipe', 'pipe', 'pipe'],
			})
				.toString()
				.trim();

			const commits = output.split('\n').map(line => {
				const [hash, ...messageParts] = line.split(' ');
				return {
					hash: hash,
					message: messageParts.join(' '),
				};
			});
			setRecentCommits(commits);
		} catch (error) {
			setRecentCommits([]);
		}
	};

	useEffect(() => {
		if (mode === 'commit-input') {
			loadRecentCommits();
			setShowCommitList(true);
			setCommitPointer(0);
		}
	}, [mode]);

	const loadCurrentChanges = async () => {
		setIsLoading(true);
		try {
			const gitChanges = getGitStatus();
			setChanges(gitChanges);
			const allPaths = gitChanges.map(c => `${c.file}:${c.type}`);
			setSelectedChanges(new Set(allPaths));
		} catch (error) {
			setMessage(`Error: ${error.message}`);
		}
		setIsLoading(false);
	};

	const loadCommitChanges = async (commit, since = false) => {
		setIsLoading(true);
		try {
			if (since) {
				const commits = getCommitsSince(commit);
				const allChanges = [];

				for (const c of commits) {
					const commitChanges = getGitCommitChanges(c);
					const msg = getCommitMessage(c);
					commitChanges.forEach(change => {
						change.commitHash = c;
						change.commitMessage = msg;
					});
					allChanges.push(...commitChanges);
				}

				const currentChanges = getGitStatus();
				currentChanges.forEach(change => {
					change.isCurrent = true;
				});
				allChanges.push(...currentChanges);

				setChanges(allChanges);
				setCommitInfo({mode: 'since', commit, count: commits.length});
			} else {
				const commitChanges = getGitCommitChanges(commit);
				const msg = getCommitMessage(commit);
				setChanges(commitChanges);
				setCommitInfo({mode: 'single', commit, message: msg});
			}

			const allPaths = changes.map(
				c => `${c.file}:${c.type}:${c.commitHash || 'current'}`,
			);
			setSelectedChanges(new Set(allPaths));
		} catch (error) {
			setMessage(`Error: ${error.message}`);
			setMode('choose');
		}
		setIsLoading(false);
	};

	const handleModeSelection = () => {
		if (choicePointer === 0) {
			setDiffMode('current');
			loadCurrentChanges();
			setMode('select');
		} else if (choicePointer === 1) {
			setDiffMode('commit');
			setMode('commit-input');
		} else if (choicePointer === 2) {
			setDiffMode('since');
			setMode('commit-input');
		}
	};

	const handleCommitSubmit = () => {
		if (commitHash) {
			if (diffMode === 'since') {
				loadCommitChanges(commitHash, true);
			} else {
				loadCommitChanges(commitHash, false);
			}
			setMode('select');
		}
	};

	const handleCommitSelect = hash => {
		setCommitHash(hash);
		if (diffMode === 'since') {
			loadCommitChanges(hash, true);
		} else {
			loadCommitChanges(hash, false);
		}
		setMode('select');
	};

	const filteredChanges = changes.filter(change => {
		if (change.commitHash) return true;
		if (!showStaged && (change.type === 'staged' || change.type === 'both'))
			return false;
		if (!showUnstaged && (change.type === 'unstaged' || change.type === 'both'))
			return false;
		return true;
	});

	const toggleSelection = useCallback(
		change => {
			const key = `${change.file}:${change.type}:${
				change.commitHash || 'current'
			}`;
			const newSelection = new Set(selectedChanges);
			if (newSelection.has(key)) {
				newSelection.delete(key);
			} else {
				newSelection.add(key);
			}
			setSelectedChanges(newSelection);
		},
		[selectedChanges],
	);

	const selectAll = useCallback(() => {
		const allKeys = filteredChanges.map(
			c => `${c.file}:${c.type}:${c.commitHash || 'current'}`,
		);
		setSelectedChanges(new Set(allKeys));
	}, [filteredChanges]);

	const clearSelection = useCallback(() => {
		setSelectedChanges(new Set());
	}, []);

	const handleExport = async type => {
		setMessage('Generating output...');

		const {branch} = getGitInfo();
		const output = [];
		output.push('# Git Changes');
		output.push('');
		output.push('## 📊 Information');
		output.push(`- 🌿 Branch: ${branch}`);

		if (commitInfo) {
			if (commitInfo.mode === 'since') {
				output.push(`- 📝 Since commit: ${commitInfo.commit}`);
			} else {
				output.push(`- 📝 Commit: ${commitInfo.commit}`);
			}
		}
		output.push('');

		if (commitInfo?.mode === 'since') {
			const changesByCommit = {};
			filteredChanges.forEach(change => {
				const key = `${change.file}:${change.type}:${
					change.commitHash || 'current'
				}`;
				if (selectedChanges.has(key)) {
					const group = change.commitHash || 'current';
					if (!changesByCommit[group]) changesByCommit[group] = [];
					changesByCommit[group].push(change);
				}
			});

			Object.entries(changesByCommit).forEach(([commit, changes]) => {
				if (commit === 'current') {
					output.push('## 💻 Current uncommitted changes');
				} else {
					const msg = changes[0].commitMessage || '';
					output.push(`## 📦 Commit ${commit.substring(0, 7)}: ${msg}`);
				}
				output.push('');

				changes.forEach(change => {
					output.push(
						`### ${formatGitStatus(change.status)} \`${change.file}\``,
					);
					const diff =
						commit === 'current'
							? getGitDiff(change.file, change.type === 'staged')
							: getGitCommitDiff(change.file, commit);
					if (diff && diff.trim()) {
						output.push('```diff');
						output.push(diff.trim());
						output.push('```');
						output.push('');
					}
				});
			});
		} else {
			const selectedStaged = changes.filter(c => {
				const key = `${c.file}:${c.type}:${c.commitHash || 'current'}`;
				return (
					selectedChanges.has(key) && (c.type === 'staged' || c.type === 'both')
				);
			});
			const selectedUnstaged = changes.filter(c => {
				const key = `${c.file}:${c.type}:${c.commitHash || 'current'}`;
				return (
					selectedChanges.has(key) &&
					(c.type === 'unstaged' || c.type === 'both')
				);
			});

			if (selectedStaged.length > 0) {
				output.push(
					commitInfo ? '## 📦 Commit Changes' : '## 📦 Staged Changes',
				);
				for (const change of selectedStaged) {
					output.push(
						`### ${formatGitStatus(change.status)} \`${change.file}\``,
					);
					const diff = commitInfo
						? getGitCommitDiff(change.file, commitInfo.commit)
						: getGitDiff(change.file, true);
					if (diff && diff.trim()) {
						output.push('```diff');
						output.push(diff.trim());
						output.push('```');
						output.push('');
					}
				}
			}

			if (selectedUnstaged.length > 0) {
				output.push('## 💻 Unstaged Changes');
				for (const change of selectedUnstaged) {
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
		}

		const content = output.join('\n');

		if (type === 'clipboard') {
			const success = await copyToClipboard(content);
			if (success) {
				setMessage(`✅ Copied to clipboard (${selectedChanges.size} changes)`);
				setTimeout(() => onBack(), 2000);
			} else {
				setMessage('❌ Failed to copy to clipboard');
			}
		} else if (type === 'file') {
			const filename = fileNameInput || generateOutputFilename('diff');
			try {
				await fs.writeFile(filename, content, 'utf8');
				setMessage(`✅ Saved to ${filename}`);
				setIsTypingFileName(false);
				setTimeout(() => onBack(), 2000);
			} catch (error) {
				setMessage(`❌ Failed to save: ${error.message}`);
			}
		}
	};

	useInput((input, key) => {
		if (isTypingFileName && key.escape) {
			setIsTypingFileName(false);
			return;
		}

		if (mode === 'choose') {
			if (key.escape || input === 'q') {
				onBack();
			} else if (key.upArrow) {
				setChoicePointer(Math.max(0, choicePointer - 1));
			} else if (key.downArrow) {
				setChoicePointer(Math.min(2, choicePointer + 1));
			} else if (key.return) {
				handleModeSelection();
			}
		} else if (mode === 'commit-input') {
			if (showCommitList && recentCommits.length > 0) {
				if (key.escape) {
					setMode('choose');
					setCommitHash('');
					setShowCommitList(true);
				} else if (key.upArrow) {
					setCommitPointer(Math.max(0, commitPointer - 1));
				} else if (key.downArrow) {
					setCommitPointer(
						Math.min(recentCommits.length - 1, commitPointer + 1),
					);
				} else if (key.return) {
					handleCommitSelect(recentCommits[commitPointer].hash);
				} else if (input === '/') {
					setShowCommitList(false);
				}
			} else {
				if (key.escape) {
					if (commitHash) {
						setShowCommitList(true);
						setCommitHash('');
					} else {
						setMode('choose');
					}
				} else if (key.tab) {
					setShowCommitList(true);
				}
			}
		} else if (mode === 'select') {
			if (key.escape || input === 'q') {
				if (commitInfo) {
					setMode('choose');
					setCommitInfo(null);
					setChanges([]);
				} else {
					onBack();
				}
			} else if (key.upArrow) {
				setPointer(Math.max(0, pointer - 1));
			} else if (key.downArrow) {
				setPointer(Math.min(filteredChanges.length - 1, pointer + 1));
			} else if (input === ' ') {
				if (filteredChanges[pointer]) {
					toggleSelection(filteredChanges[pointer]);
				}
			} else if (input === 'a') {
				selectAll();
			} else if (input === 'c') {
				clearSelection();
			} else if (input === 's' && !commitInfo) {
				setShowStaged(!showStaged);
			} else if (input === 'u' && !commitInfo) {
				setShowUnstaged(!showUnstaged);
			} else if (input === 'o' && selectedChanges.size > 0) {
				setMode('export');
			}
		} else if (mode === 'export' && !isTypingFileName) {
			if (key.escape || input === 'q') {
				setMode('select');
				setMessage('');
			} else if (key.upArrow) {
				setExportOption(Math.max(0, exportOption - 1));
			} else if (key.downArrow) {
				setExportOption(Math.min(1, exportOption + 1));
			} else if (key.return) {
				if (exportOption === 0) {
					handleExport('clipboard');
				} else {
					setIsTypingFileName(true);
					setFileNameInput(generateOutputFilename('diff'));
				}
			}
		}
	});

	if (mode === 'choose') {
		const choices = [
			{label: '📝 Current changes', value: 'current'},
			{label: '📦 From specific commit', value: 'commit'},
			{label: '📅 Since commit (all changes)', value: 'since'},
		];

		return (
			<Box flexDirection="column">
				<Text color="green" bold>
					🔄 Git Changes Mode
				</Text>
				<Text> </Text>
				<Text>Select what to view:</Text>
				<Text> </Text>

				{choices.map((choice, index) => (
					<Text
						key={choice.value}
						color={index === choicePointer ? 'cyan' : 'white'}
					>
						{index === choicePointer ? '▶ ' : '  '}
						{choice.label}
					</Text>
				))}

				<Text> </Text>
				<Text color="gray">↑↓ Navigate | ⏎ Select | ESC Back</Text>
			</Box>
		);
	}

	if (mode === 'commit-input') {
		if (showCommitList && recentCommits.length > 0) {
			return (
				<Box flexDirection="column">
					<Text color="green" bold>
						{diffMode === 'since'
							? '📅 Select commit to view all changes since'
							: '📦 Select commit'}
					</Text>
					<Text> </Text>
					<Text color="gray">
						Recent commits (↑↓ to navigate, Enter to select, / to type
						manually):
					</Text>
					<Text> </Text>

					<Box flexDirection="column" height={15}>
						{recentCommits.slice(0, 15).map((commit, index) => (
							<Text
								key={commit.hash}
								color={index === commitPointer ? 'cyan' : 'white'}
							>
								{index === commitPointer ? '▶ ' : '  '}
								<Text color="yellow">{commit.hash}</Text>{' '}
								{commit.message.substring(0, 50)}
								{commit.message.length > 50 ? '...' : ''}
							</Text>
						))}
					</Box>

					<Text> </Text>
					<Text color="gray">⏎ Select | / Type manually | ESC Back</Text>
				</Box>
			);
		}

		return (
			<Box flexDirection="column">
				<Text color="green" bold>
					{diffMode === 'since'
						? '📅 Enter commit to view all changes since'
						: '📦 Enter commit hash'}
				</Text>
				<Text> </Text>
				<Text>Commit hash (or HEAD~n):</Text>
				<TextInput
					value={commitHash}
					onChange={setCommitHash}
					onSubmit={handleCommitSubmit}
				/>
				<Text> </Text>
				<Text color="gray">
					Press Enter to continue, Tab to see list, ESC to go back
				</Text>
			</Box>
		);
	}

	if (isLoading) {
		return (
			<Box>
				<Text color="yellow">Loading changes...</Text>
			</Box>
		);
	}

	if (mode === 'export' && isTypingFileName) {
		return (
			<Box flexDirection="column">
				<Text color="green" bold>
					📄 Save to File
				</Text>
				<Text> </Text>
				<Text>Enter filename (or press Enter for default):</Text>
				<TextInput
					value={fileNameInput}
					onChange={setFileNameInput}
					onSubmit={() => handleExport('file')}
				/>
				<Text> </Text>
				<Text color="gray">Press ESC to cancel</Text>
			</Box>
		);
	}

	if (mode === 'export') {
		const options = [
			{label: '📋 Copy to clipboard', value: 'clipboard'},
			{label: '📄 Save to file', value: 'file'},
		];

		return (
			<Box flexDirection="column">
				<Text color="green" bold>
					📤 Export Options
				</Text>
				<Text> </Text>
				<Text>Selected: {selectedChanges.size} changes</Text>
				<Text> </Text>

				{options.map((option, index) => (
					<Text
						key={option.value}
						color={index === exportOption ? 'cyan' : 'white'}
					>
						{index === exportOption ? '▶ ' : '  '}
						{option.label}
					</Text>
				))}

				<Text> </Text>
				<Text color="gray">↑↓ Navigate | ⏎ Select | ESC Back</Text>
				{message && (
					<>
						<Text> </Text>
						<Text color="yellow">{message}</Text>
					</>
				)}
			</Box>
		);
	}

	return (
		<Box flexDirection="column">
			<Box flexDirection="row">
				<Text color="green" bold>
					🔄 Git Changes
				</Text>
				<Box marginLeft={2}>
					<Text color="gray">
						{commitInfo
							? commitInfo.mode === 'since'
								? `Since ${commitInfo.commit.substring(0, 7)} (${
										commitInfo.count
								  } commits + current)`
								: `Commit ${commitInfo.commit.substring(0, 7)}`
							: `${selectedChanges.size} selected | 
							${showStaged ? 'Staged ✓' : 'Staged ✗'} | 
							${showUnstaged ? 'Unstaged ✓' : 'Unstaged ✗'}`}
					</Text>
				</Box>
			</Box>

			<Text> </Text>
			<Text color="gray">{'─'.repeat(50)}</Text>
			<Text> </Text>

			{filteredChanges.length === 0 ? (
				<Text color="gray">No changes found</Text>
			) : (
				filteredChanges.map((change, index) => {
					const isPointed = index === pointer;
					const key = `${change.file}:${change.type}:${
						change.commitHash || 'current'
					}`;
					const isSelected = selectedChanges.has(key);
					const statusIcon = formatGitStatus(change.status);

					let label = '';
					if (change.commitHash) {
						label = `[${change.commitHash.substring(0, 7)}]`;
					} else if (change.isCurrent) {
						const typeLabel =
							change.type === 'both'
								? '[S+U]'
								: change.type === 'staged'
								? '[S]'
								: '[U]';
						label = typeLabel;
					} else {
						const typeLabel =
							change.type === 'both'
								? '[S+U]'
								: change.type === 'staged'
								? '[S]'
								: '[U]';
						label = typeLabel;
					}

					return (
						<Text key={key} color={isPointed ? 'cyan' : 'white'}>
							{isPointed ? '▶ ' : '  '}
							{isSelected ? '[✓] ' : '[ ] '}
							{statusIcon} {label} {change.file}
						</Text>
					);
				})
			)}

			<Text> </Text>
			<Text color="gray">{'─'.repeat(50)}</Text>
			<Text color="gray">↑↓ Navigate | ␣ Select | a All | c Clear</Text>
			<Text color="gray">
				{!commitInfo && 's Toggle staged | u Toggle unstaged | '}
				{selectedChanges.size > 0 ? 'o Export | ' : ''}
				ESC Back
			</Text>

			{message && (
				<>
					<Text> </Text>
					<Text color="yellow">{message}</Text>
				</>
			)}
		</Box>
	);
}
