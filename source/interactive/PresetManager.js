import React, {useState, useEffect} from 'react';
import {Box, Text} from 'ink';
import {useInput} from 'ink';
import TextInput from 'ink-text-input';
import {PresetService} from '../services/presetService.js';
import fs from 'fs';
import path from 'path';

const presetService = new PresetService();

export default function PresetManager({selectedFiles, onApply, onBack}) {
	const [presets, setPresets] = useState([]);
	const [mode, setMode] = useState('list'); // 'list', 'save', 'delete'
	const [pointer, setPointer] = useState(0);
	const [presetName, setPresetName] = useState('');

	useEffect(() => {
		loadPresets();
	}, []);

	const loadPresets = async () => {
		const loaded = await presetService.loadPresets();
		setPresets(loaded);
	};

	const handleSave = async () => {
		if (presetName) {
			await presetService.savePreset(presetName, selectedFiles);
			await loadPresets();
			setMode('list');
			setPresetName('');
		}
	};

	const handleApply = async preset => {
		const validFiles = new Set();
		let removedCount = 0;

		for (const filePath of preset.selectedFiles) {
			// Convertir en chemin absolu si nécessaire
			const fullPath = path.isAbsolute(filePath)
				? filePath
				: path.join(process.cwd(), filePath);

			// Vérifier si le fichier existe encore
			if (fs.existsSync(fullPath)) {
				validFiles.add(fullPath);
			} else {
				removedCount++;
			}
		}

		// Afficher un message si des fichiers ont été supprimés
		if (removedCount > 0) {
			console.log(`⚠️  ${removedCount} files from preset no longer exist`);
		}

		onApply(validFiles);
		onBack();
	};

	const handleDelete = async id => {
		await presetService.deletePreset(id);
		await loadPresets();
		setMode('list');
	};

	useInput((input, key) => {
		if (mode === 'list') {
			if (key.escape || input === 'q') {
				onBack();
			} else if (key.upArrow) {
				setPointer(Math.max(0, pointer - 1));
			} else if (key.downArrow) {
				const maxIndex =
					selectedFiles.size > 0 ? presets.length + 1 : presets.length;
				setPointer(Math.min(maxIndex, pointer + 1));
			} else if (key.return) {
				if (pointer < presets.length) {
					handleApply(presets[pointer]);
				} else if (pointer === presets.length && selectedFiles.size > 0) {
					setMode('save');
				} else if (pointer === presets.length + 1) {
					setMode('delete');
					setPointer(0);
				}
			}
		} else if (mode === 'save') {
			if (key.escape) {
				setMode('list');
			}
		} else if (mode === 'delete') {
			if (key.escape) {
				setMode('list');
			} else if (key.upArrow) {
				setPointer(Math.max(0, pointer - 1));
			} else if (key.downArrow) {
				setPointer(Math.min(presets.length - 1, pointer + 1));
			} else if (key.return) {
				handleDelete(presets[pointer].id);
			}
		}
	});

	if (mode === 'save') {
		return (
			<Box flexDirection="column">
				<Text color="cyan" bold>
					💾 Save Preset
				</Text>
				<Text> </Text>
				<Text>Enter preset name:</Text>
				<TextInput
					value={presetName}
					onChange={setPresetName}
					onSubmit={handleSave}
				/>
				<Text> </Text>
				<Text color="gray">Press Enter to save, ESC to cancel</Text>
			</Box>
		);
	}

	if (mode === 'delete') {
		return (
			<Box flexDirection="column">
				<Text color="red" bold>
					❌ Delete Preset
				</Text>
				<Text> </Text>
				{presets.map((preset, i) => (
					<Text key={preset.id} color={i === pointer ? 'cyan' : 'white'}>
						{i === pointer ? '▶ ' : '  '}
						{preset.name} ({preset.selectedFiles.length} files)
					</Text>
				))}
				<Text> </Text>
				<Text color="gray">Press Enter to delete, ESC to cancel</Text>
			</Box>
		);
	}

	return (
		<Box flexDirection="column">
			<Text color="cyan" bold>
				📦 Preset Manager
			</Text>
			<Text> </Text>

			{presets.length === 0 && selectedFiles.size === 0 ? (
				<>
					<Text color="gray">No presets saved yet.</Text>
					<Text color="gray">
						Select files first, then press &apos;p&apos; to save.
					</Text>
				</>
			) : (
				<>
					{presets.map((preset, i) => (
						<Text key={preset.id} color={i === pointer ? 'cyan' : 'white'}>
							{i === pointer ? '▶ ' : '  '}⭐ {preset.name} (
							{preset.selectedFiles.length} files)
						</Text>
					))}

					{selectedFiles.size > 0 && (
						<Text color={pointer === presets.length ? 'cyan' : 'white'}>
							{pointer === presets.length ? '▶ ' : '  '}💾 Save current
							selection
						</Text>
					)}

					{presets.length > 0 && (
						<Text color={pointer === presets.length + 1 ? 'cyan' : 'white'}>
							{pointer === presets.length + 1 ? '▶ ' : '  '}❌ Delete a preset
						</Text>
					)}
				</>
			)}

			<Text> </Text>
			<Text color="gray">↑↓ Navigate | Enter Select | ESC Back</Text>
		</Box>
	);
}
