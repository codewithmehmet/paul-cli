#!/usr/bin/env node
import React from 'react';
import {render} from 'ink';
import meow from 'meow';
import App from './app.js';
import {executeLsDirect} from './commands/ls.js';
import {executeDiffDirect} from './commands/diff.js';

const cli = meow(
	`
		Usage
		  $ paul          Interactive mode
		  $ paul ls       Direct scan with copy & content
		  $ paul diff     Direct git diff with copy

		Examples
		  $ paul
		  $ paul ls
		  $ paul diff
	`,
	{
		importMeta: import.meta,
	},
);

const command = cli.input[0];

if (command === 'ls') {
	executeLsDirect();
} else if (command === 'diff') {
	executeDiffDirect();
} else {
	render(<App />);
}
