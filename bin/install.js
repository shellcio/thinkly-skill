#!/usr/bin/env node

const fs = require('fs');
const path = require('path');
const os = require('os');

console.log('Installing Thinkly V2 Engineering Skill...');

const homedir = os.homedir();
const targetDir = path.join(homedir, '.agents', 'skills', 'thinkly-v2');

function copyFolderSync(from, to) {
  if (!fs.existsSync(to)) {
    fs.mkdirSync(to, { recursive: true });
  }
  fs.readdirSync(from).forEach((element) => {
    const stat = fs.lstatSync(path.join(from, element));
    if (stat.isFile()) {
      fs.copyFileSync(path.join(from, element), path.join(to, element));
    } else if (stat.isDirectory()) {
      copyFolderSync(path.join(from, element), path.join(to, element));
    }
  });
}

try {
  const packageDir = path.join(__dirname, '..');
  
  if (!fs.existsSync(targetDir)) {
    fs.mkdirSync(targetDir, { recursive: true });
  }

  fs.copyFileSync(path.join(packageDir, 'SKILL.md'), path.join(targetDir, 'SKILL.md'));
  console.log('- SKILL.md copied');

  const folders = ['knowledge', 'templates', 'examples'];
  folders.forEach((folder) => {
    const sourceFolder = path.join(packageDir, folder);
    const targetFolder = path.join(targetDir, folder);
    if (fs.existsSync(sourceFolder)) {
      copyFolderSync(sourceFolder, targetFolder);
      console.log(`- Folder "${folder}" copied`);
    }
  });

  console.log('\nSuccess! Thinkly V2 Skill installed to:');
  console.log(targetDir);
  console.log('Now your AI agent (Cursor, Claude, Gemini, Antigravity) will automatically load and apply Thinkly principles.');
} catch (error) {
  console.error('Installation failed:', error.message);
  process.exit(1);
}
