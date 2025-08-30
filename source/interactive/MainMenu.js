import React from 'react';
import {Box, Text} from 'ink';
import SelectInput from 'ink-select-input';

export default function MainMenu({onSelect}) {
	const items = [
		{label: '📁 Scan files', value: 'ls'},
		{label: '🔄 Git changes', value: 'diff'},
	];

	const handleSelect = item => {
		onSelect(item.value);
	};

	return (
		<Box flexDirection="column">
			<Text color="cyan" bold>
				🚀 Paul CLI
			</Text>
			<Text> </Text>
			<SelectInput items={items} onSelect={handleSelect} />
		</Box>
	);
}
