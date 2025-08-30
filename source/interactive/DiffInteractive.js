import React, {useState, useEffect, useCallback} from 'react';
import {Box, Text} from 'ink';
import {useInput} from 'ink';
import TextInput from 'ink-text-input';
import {
	getGitStatus,
	getGitDiff,
	getGitInfo,
	formatGitStatus,
} from '../core/git.js';
import {generateOutputFilename} from '../utils/output.js';
import {copyToClipboard} from '../utils/clipboard.js';
import fs from 'fs/promises';

export default function DiffInteractive({onBack}) {
	const [changes, setChanges] = useState([]);
	const [selectedChanges, setSelectedChanges] = useState(new Set());
	const [isLoading, setIsLoading] = useState(true);
	const [mode, setMode] = useState('select'); // 'select', 'export'
	const [pointer, setPointer] = useState(0);
	const [message, setMessage] = useState('');
	const [exportOption, setExportOption] = useState(0);
	const [showStaged, setShowStaged] = useState(true);
	const [showUnstaged, setShowUnstaged] = useState(true);
	const [fileNameInput, setFileNameInput] = useState('');
	const [isTypingFileName, setIsTypingFileName] = useState(false);

	useEffect(() => {
		loadChanges();
	}, []);

	const loadChanges = async () => {
		setIsLoading(true);
		try {
			const gitChanges = getGitStatus();
			setChanges(gitChanges);
			// Auto-select all by default
			const allPaths = gitChanges.map(c => `${c.file}:${c.type}`);
			setSelectedChanges(new Set(allPaths));
		} catch (error) {
			setMessage(`Error: ${error.message}`);
		}
		setIsLoading(false);
	};

	const filteredChanges = changes.filter(change => {
		if (!showStaged && (change.type === 'staged' || change.type === 'both'))
			return false;
		if (!showUnstaged && (change.type === 'unstaged' || change.type === 'both'))
			return false;
		return true;
	});

	const toggleSelection = useCallback(
		change => {
			const key = `${change.file}:${change.type}`;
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
		const allKeys = filteredChanges.map(c => `${c.file}:${c.type}`);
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
		output.push('');

		// Group selected changes
		const selectedStaged = changes.filter(
			c =>
				selectedChanges.has(`${c.file}:${c.type}`) &&
				(c.type === 'staged' || c.type === 'both'),
		);
		const selectedUnstaged = changes.filter(
			c =>
				selectedChanges.has(`${c.file}:${c.type}`) &&
				(c.type === 'unstaged' || c.type === 'both'),
		);

		if (selectedStaged.length > 0) {
			output.push('## 📦 Staged Changes');
			for (const change of selectedStaged) {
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

		if (selectedUnstaged.length > 0) {
			output.push('## 💻 Unstaged Changes');
			for (const change of selectedUnstaged) {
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

		if (mode === 'select') {
			if (key.escape || input === 'q') {
				onBack();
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
			} else if (input === 's') {
				setShowStaged(!showStaged);
			} else if (input === 'u') {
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

	if (isLoading) {
		return (
			<Box>
				<Text color="yellow">Loading git changes...</Text>
			</Box>
		);
	}

	if (changes.length === 0) {
		return (
			<Box flexDirection="column">
				<Text color="yellow">No changes detected</Text>
				<Text> </Text>
				<Text color="gray">Press ESC to go back</Text>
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

	// Select mode
	return (
		<Box flexDirection="column">
			<Box flexDirection="row">
				<Text color="green" bold>
					🔄 Git Changes
				</Text>
				<Box marginLeft={2}>
					<Text color="gray">
						{selectedChanges.size} selected |
						{showStaged ? ' Staged ✓' : ' Staged ✗'} |
						{showUnstaged ? ' Unstaged ✓' : ' Unstaged ✗'}
					</Text>
				</Box>
			</Box>

			<Text> </Text>
			<Text color="gray">{'─'.repeat(50)}</Text>
			<Text> </Text>

			{filteredChanges.length === 0 ? (
				<Text color="gray">No changes match current filters</Text>
			) : (
				filteredChanges.map((change, index) => {
					const isPointed = index === pointer;
					const key = `${change.file}:${change.type}`;
					const isSelected = selectedChanges.has(key);
					const statusIcon = formatGitStatus(change.status);
					const typeLabel =
						change.type === 'both'
							? '[S+U]'
							: change.type === 'staged'
							? '[S]'
							: '[U]';

					return (
						<Text key={key} color={isPointed ? 'cyan' : 'white'}>
							{isPointed ? '▶ ' : '  '}
							{isSelected ? '[✓] ' : '[ ] '}
							{statusIcon} {typeLabel} {change.file}
						</Text>
					);
				})
			)}

			<Text> </Text>
			<Text color="gray">{'─'.repeat(50)}</Text>
			<Text color="gray">↑↓ Navigate | ␣ Select | a All | c Clear</Text>
			<Text color="gray">
				s Toggle staged | u Toggle unstaged |
				{selectedChanges.size > 0 ? ' o Export | ' : ' '}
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
