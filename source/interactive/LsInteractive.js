import React, {useState, useEffect, useCallback} from 'react';
import {Box, Text} from 'ink';
import {useInput} from 'ink';
import {Scanner} from '../core/scanner.js';
import {generateOutput} from '../utils/output.js';
import {copyToClipboard} from '../utils/clipboard.js';
import {formatSize} from '../utils/output.js';
import FileSelector from './FileSelector.js';

export default function LsInteractive({onBack}) {
	const [items, setItems] = useState([]);
	const [selectedFiles, setSelectedFiles] = useState(new Set());
	const [isLoading, setIsLoading] = useState(true);
	const [mode, setMode] = useState('select'); // 'select' or 'output'
	const [message, setMessage] = useState('');
	const [exportOption, setExportOption] = useState(0); // 0: clipboard, 1: file

	// Load files on mount
	useEffect(() => {
		loadFiles();
	}, []);

	const loadFiles = async () => {
		setIsLoading(true);
		const scanner = new Scanner({
			path: process.cwd(),
			includeContent: false,
		});
		const scannedItems = await scanner.scan();
		setItems(scannedItems);
		setIsLoading(false);
	};

	const handleSelectionChange = useCallback(newSelection => {
		setSelectedFiles(newSelection);
	}, []);

	const handleExport = async type => {
		setMessage('Generating output...');

		// Get all selected file paths
		const selectedPaths = Array.from(selectedFiles);

		// Generate output
		const output = await generateOutput({
			selectedFiles: selectedPaths,
			includeContent: true,
			includeTree: true,
		});

		if (type === 'clipboard') {
			const success = await copyToClipboard(output);
			if (success) {
				setMessage(`✅ Copied to clipboard (${selectedPaths.length} files)`);
				setTimeout(() => onBack(), 2000);
			} else {
				setMessage('❌ Failed to copy to clipboard');
			}
		} else if (type === 'file') {
			// TODO: Implement file save
			setMessage('File save not implemented yet');
		}
	};

	useInput((input, key) => {
		if (mode === 'output') {
			if (key.escape || input === 'q') {
				setMode('select');
				setMessage('');
			} else if (key.upArrow) {
				setExportOption(Math.max(0, exportOption - 1));
			} else if (key.downArrow) {
				setExportOption(Math.min(1, exportOption + 1));
			} else if (key.return) {
				handleExport(exportOption === 0 ? 'clipboard' : 'file');
			}
		}
	});

	if (isLoading) {
		return (
			<Box>
				<Text color="yellow">Loading files...</Text>
			</Box>
		);
	}

	if (mode === 'output') {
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
				<Text>Selected: {selectedFiles.size} files</Text>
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
				<Text> </Text>
				{message && <Text color="yellow">{message}</Text>}
			</Box>
		);
	}

	return (
		<FileSelector
			items={items}
			selectedFiles={selectedFiles}
			onSelectionChange={handleSelectionChange}
			onBack={onBack}
			onExport={() => setMode('output')}
		/>
	);
}
