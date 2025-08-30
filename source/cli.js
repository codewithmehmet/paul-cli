#!/usr/bin/env node
import React from 'react';
import {render} from 'ink';
import meow from 'meow';
import App from './app.js';
import {executeLsDirect} from './commands/ls.js';
import {executeDiffDirect} from './commands/diff.js';
import {executeInitDirect} from './commands/init.js';

const cli = meow(
	`
		Usage
		  $ paul          Interactive mode
		  $ paul ls       Direct scan with copy & content
		  $ paul diff     Direct git diff with copy
  		  $ paul init     Create .paulignore file

		Examples
		  $ paul
		  $ paul ls
		  $ paul diff
		  $ paul init
	`,
	{
		importMeta: import.meta,
	},
);

const command = cli.input[0];

if (command === 'init') {
	executeInitDirect();
} else if (command === 'ls') {
	executeLsDirect(cli.flags);
} else if (command === 'diff') {
	executeDiffDirect(cli.flags);
} else {
	render(<App />);
}
