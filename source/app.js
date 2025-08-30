import React, {useState} from 'react';
import {Box} from 'ink';
import MainMenu from './interactive/MainMenu.js';
import LsInteractive from './interactive/LsInteractive.js';
import DiffInteractive from './interactive/DiffInteractive.js';

export default function App() {
	const [currentView, setCurrentView] = useState('menu');

	const handleMenuSelect = option => {
		setCurrentView(option);
	};

	const handleBack = () => {
		setCurrentView('menu');
	};

	return (
		<Box flexDirection="column">
			{currentView === 'menu' && <MainMenu onSelect={handleMenuSelect} />}
			{currentView === 'ls' && <LsInteractive onBack={handleBack} />}
			{currentView === 'diff' && <DiffInteractive onBack={handleBack} />}
		</Box>
	);
}
