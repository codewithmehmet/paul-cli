import path from 'path';
import fs from 'fs';
import {getFileContent, getFileExtension} from './file.js';
import {Scanner} from '../core/scanner.js';
import {LANGUAGE_MAP} from '../core/patterns.js';

export function formatSize(bytes) {
	if (bytes === 0) return '0B';
	const units = ['B', 'KB', 'MB', 'GB'];
	const k = 1024;
	const i = Math.floor(Math.log(bytes) / Math.log(k));
	return `${(bytes / Math.pow(k, i)).toFixed(i === 0 ? 0 : 1)}${units[i]}`;
}

export function formatDate(date = new Date()) {
	return date.toISOString().split('T')[0];
}

export function getLanguage(filename) {
	const ext = path.extname(filename);
	return LANGUAGE_MAP[ext] || ext.slice(1) || 'txt';
}

export async function generateOutput(options) {
	const {
		selectedFiles = [],
		includeContent = true,
		includeTree = true,
		rootPath = process.cwd(),
	} = options;

	const output = [];
	const projectName = path.basename(rootPath);

	output.push(`# Project Context: ${projectName}`);
	output.push(`Generated: ${formatDate()}`);
	output.push('');

	// Project structure
	if (includeTree) {
		output.push('## Project Structure');
		output.push('');

		const scanner = new Scanner({
			path: rootPath,
			includeContent: false,
		});

		const items = await scanner.scan();
		const tree = generateTree(items);
		output.push('```');
		output.push(...tree);
		output.push('```');
		output.push('');
	}

	// File contents
	if (includeContent && selectedFiles.length > 0) {
		output.push('## File Contents');
		output.push('');

		for (const filePath of selectedFiles) {
			const relativePath = path.relative(rootPath, filePath);
			output.push(`### ${relativePath}`);
			output.push('');

			const content = getFileContent(filePath);
			const language = getLanguage(filePath);

			output.push(`\`\`\`${language}`);
			output.push(content);
			output.push('```');
			output.push('');
		}
	}

	return output.join('\n');
}

export function generateTree(items, prefix = '') {
	const tree = [];

	items.forEach((item, index) => {
		const isLast = index === items.length - 1;
		const connector = isLast ? '└── ' : '├── ';
		const extension = isLast ? '    ' : '│   ';

		const sizeStr = item.size ? ` (${formatSize(item.size)})` : '';
		const icon = item.type === 'directory' ? '📁' : '📄';

		tree.push(`${prefix}${connector}${icon} ${item.name}${sizeStr}`);

		if (item.children) {
			const childTree = generateTree(item.children, prefix + extension);
			tree.push(...childTree);
		}
	});

	return tree;
}

export function generateOutputFilename(prefix = 'context') {
	const timestamp = formatDate().replace(/[:.]/g, '-');
	return `${prefix}-${timestamp}.md`;
}
