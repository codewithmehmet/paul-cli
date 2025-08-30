import React from 'react';
import {Box, Text} from 'ink';
import {useInput} from 'ink';

export default function LsInteractive({onBack}) {
	useInput((input, key) => {
		if (key.escape || input === 'q') {
			onBack();
		}
	});

	// TODO: Intégrer la logique de scanner-cli ici
	console.log('LS Interactive mode activated');

	return (
		<Box flexDirection="column">
			<Text color="green" bold>
				📂 File Scanner
			</Text>
			<Text> </Text>
			<Text>TODO: File selection interface</Text>
			<Text> </Text>
			<Text dimColor>Press ESC or Q to go back</Text>
		</Box>
	);
}
