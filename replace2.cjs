const fs = require('fs');
const path = require('path');

const emojiMap = {
  '📋': '<i class="ph ph-clipboard-text"></i>',
  '✏️': '<i class="ph ph-pencil-simple"></i>',
  '🗑️': '<i class="ph ph-trash"></i>',
  '💾': '<i class="ph ph-floppy-disk"></i>',
  '👁️': '<i class="ph ph-eye"></i>',
  '🙈': '<i class="ph ph-eye-slash"></i>',
  '⚠️': '<i class="ph ph-warning"></i>',
  '🔍': '<i class="ph ph-magnifying-glass"></i>',
  'ℹ️': '<i class="ph ph-info"></i>',
  '✍️': '<i class="ph ph-pen"></i>',
  '➕': '<i class="ph ph-plus"></i>',
  '⚖️': '<i class="ph ph-scales"></i>',
  '🏠': '<i class="ph ph-house"></i>',
  '👥': '<i class="ph ph-users"></i>',
  '👨‍🏫': '<i class="ph ph-chalkboard-teacher"></i>',
  '🎓': '<i class="ph ph-student"></i>',
  '🏫': '<i class="ph ph-buildings"></i>',
  '📚': '<i class="ph ph-books"></i>',
  '📥': '<i class="ph ph-download-simple"></i>',
  '📊': '<i class="ph ph-chart-bar"></i>',
  '📄': '<i class="ph ph-file-text"></i>',
  '🚪': '<i class="ph ph-sign-out"></i>',
  '📝': '<i class="ph ph-notebook"></i>'
};

function processDirectory(dir) {
  const files = fs.readdirSync(dir);
  for (const file of files) {
    const fullPath = path.join(dir, file);
    if (fs.statSync(fullPath).isDirectory()) {
      processDirectory(fullPath);
    } else if (fullPath.endsWith('.js')) {
      try {
        let content = fs.readFileSync(fullPath, 'utf8');
        let modified = false;
        
        for (const [emoji, icon] of Object.entries(emojiMap)) {
          if (content.includes(emoji)) {
            content = content.split(emoji).join(icon);
            modified = true;
          }
        }
        
        if (modified) {
          fs.writeFileSync(fullPath, content, 'utf8');
          console.log('Updated ' + fullPath);
        }
      } catch (err) {
        console.error('Failed on file ' + fullPath + ' - ' + err.message);
      }
    }
  }
}

try {
  const root = process.cwd();
  processDirectory(path.join(root, 'src'));
  console.log('Done!');
} catch (e) {
  console.error('Fatal error', e);
}
