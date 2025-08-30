import fs from 'fs';
import path from 'path';
import {createIgnoreFilter, shouldIgnorePath} from './ignore.js';
import {
	getFileContent,
	getFileExtension,
	shouldIgnoreFile,
} from '../utils/file.js';
import {BINARY_EXTENSIONS} from './patterns.js';

export class Scanner {
	constructor(options) {
		this.options = {
			path: options.path || process.cwd(),
			includeContent: options.includeContent || false,
			maxContentSize: options.maxContentSize || 1000,
		};
		this.context = {
			rootPath: path.resolve(this.options.path),
			ignoreFilter: createIgnoreFilter(path.resolve(this.options.path)),
		};
	}

	async scan() {
		try {
			const stats = await fs.promises.stat(this.context.rootPath);
			if (stats.isDirectory()) {
				return this.scanDirectory(this.context.rootPath, 0);
			} else {
				return [this.getFileInfo(this.context.rootPath, 0)];
			}
		} catch (error) {
			throw new Error(`Failed to scan path: ${this.context.rootPath}`);
		}
	}

	async scanDirectory(dirPath, level) {
		const items = [];

		try {
			const dirRelativePath = path.relative(this.context.rootPath, dirPath);
			if (
				this.context.ignoreFilter &&
				dirRelativePath &&
				shouldIgnorePath(
					this.context.ignoreFilter,
					this.context.rootPath,
					dirPath,
				)
			) {
				// console.log(`Ignoring directory: ${dirRelativePath}`);
				return items;
			}

			const files = await fs.promises.readdir(dirPath);

			for (const file of files) {
				const fullPath = path.join(dirPath, file);
				const relativePath = path.relative(this.context.rootPath, fullPath);

				// Vérifier d'abord avec shouldIgnoreFile (IGNORED_PATTERNS)
				if (shouldIgnoreFile(file)) {
					continue;
				}

				// Puis vérifier avec shouldIgnorePath (.gitignore/.scanignore)
				if (
					this.context.ignoreFilter &&
					shouldIgnorePath(
						this.context.ignoreFilter,
						this.context.rootPath,
						fullPath,
					)
				) {
					// console.log(`Ignoring: ${relativePath}`);
					continue;
				}

				const stats = await fs.promises.stat(fullPath);

				if (stats.isDirectory()) {
					const children = await this.scanDirectory(fullPath, level + 1);
					if (children.length > 0) {
						items.push({
							name: file,
							path: fullPath,
							type: 'directory',
							level,
							children,
						});
					}
				} else {
					items.push(this.getFileInfo(fullPath, level));
				}
			}

			return items.sort((a, b) => {
				if (a.type === b.type) {
					return a.name.localeCompare(b.name);
				}
				return a.type === 'directory' ? -1 : 1;
			});
		} catch (error) {
			console.error(`Error scanning directory ${dirPath}:`, error);
			return items;
		}
	}

	getFileInfo(filePath, level) {
		const stats = fs.statSync(filePath);
		const info = {
			name: path.basename(filePath),
			path: filePath,
			type: 'file',
			size: stats.size,
			level,
		};

		// Compter les lignes pour les fichiers texte
		const ext = path.extname(filePath).toLowerCase();
		if (!BINARY_EXTENSIONS.includes(ext)) {
			try {
				const content = fs.readFileSync(filePath, 'utf8');
				info.lines = content.split('\n').length;
			} catch {
				// Fichier non lisible
			}
		}

		if (this.options.includeContent) {
			info.extension = getFileExtension(filePath);
			info.content = getFileContent(filePath, this.options.maxContentSize);
		}

		return info;
	}
}
