import React from 'react';
import {Box, Text} from 'ink';
import {useInput} from 'ink';

export default function DiffInteractive({onBack}) {
	useInput((input, key) => {
		if (key.escape || input === 'q') {
			onBack();
		}
	});

	// TODO: Intégrer la logique git de scan-cli ici
	console.log('DIFF Interactive mode activated');

	return (
		<Box flexDirection="column">
			<Text color="yellow" bold>
				📝 Git Changes
			</Text>
			<Text> </Text>
			<Text>TODO: Git changes selection interface</Text>
			<Text> </Text>
			<Text dimColor>Press ESC or Q to go back</Text>
		</Box>
	);
}
