import {spawn} from 'child_process';

export function copyToClipboard(content) {
	return new Promise(resolve => {
		const platform = process.platform;
		let cmd, args;

		if (platform === 'darwin') {
			cmd = 'pbcopy';
			args = [];
		} else if (platform === 'linux') {
			cmd = 'xclip';
			args = ['-selection', 'clipboard'];
		} else if (platform === 'win32') {
			cmd = 'clip';
			args = [];
		} else {
			resolve(false);
			return;
		}

		const proc = spawn(cmd, args);

		proc.on('error', () => {
			// Try xsel as fallback on Linux
			if (platform === 'linux') {
				const xsel = spawn('xsel', ['--clipboard', '--input']);
				xsel.on('error', () => resolve(false));
				xsel.on('close', code => resolve(code === 0));
				xsel.stdin.write(content);
				xsel.stdin.end();
			} else {
				resolve(false);
			}
		});

		proc.on('close', code => {
			resolve(code === 0);
		});

		proc.stdin.write(content);
		proc.stdin.end();
	});
}
