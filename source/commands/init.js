import fs from 'fs';
import path from 'path';

const DEFAULT_PAULIGNORE_CONTENT = `# Files to ignore specifically for paul-cli
# Note: This file complements your .gitignore rules

# Example rules:
# docs/generated/     # Ignore 'generated' directory and its contents
# temp.*             # Ignore files starting with 'temp'
# *.draft            # Ignore files ending with .draft

# Common ignores
*.log
*.tmp
.env.local
.env.*.local

# IDE
.idea/
.vscode/
*.swp
*.swo

# OS
.DS_Store
Thumbs.db
`;

export function executeInitDirect() {
	const paulignorePath = path.join(process.cwd(), '.paulignore');

	// Check if file already exists
	if (fs.existsSync(paulignorePath)) {
		console.log('⚠️  .paulignore file already exists.');
		console.log('Use --force to overwrite.');
		process.exit(0);
	}

	try {
		// Create file
		fs.writeFileSync(paulignorePath, DEFAULT_PAULIGNORE_CONTENT, 'utf8');
		console.log('✅ .paulignore file created successfully!');
		console.log(
			'📝 Edit .paulignore to customize what files to exclude from scanning.',
		);
	} catch (error) {
		console.error('❌ Error creating file:', error.message);
		process.exit(1);
	}

	process.exit(0);
}
