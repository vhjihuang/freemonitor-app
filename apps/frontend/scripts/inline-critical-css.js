const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

function inlineCriticalCSS() {
  const layoutPath = path.join(process.cwd(), 'src/app/layout.tsx');
  const criticalCssPath = path.join(process.cwd(), 'public/critical.css');
  const criticalMinCssPath = path.join(process.cwd(), 'public/critical.min.css');
  
  if (!fs.existsSync(criticalCssPath)) {
    console.log('Critical CSS file not found, running extraction first...');
    require('./extract-critical-css.js');
  }
  
  const criticalCss = fs.readFileSync(criticalCssPath, 'utf8');
  
  const criticalMinCss = criticalCss
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\s+/g, ' ')
    .replace(/;\s*}/g, '}')
    .trim();
  
  const hash = crypto.createHash('md5').update(criticalMinCss).digest('hex').substring(0, 8);
  
  fs.writeFileSync(criticalMinCssPath, criticalMinCss);
  
  const inlineHead = `      {/* Critical CSS (v${hash}) */}
      <style
        dangerouslySetInnerHTML={{
          __html: \`${criticalMinCss}\`
        }}
      />`;
  
  const layoutContent = fs.readFileSync(layoutPath, 'utf8');
  
  if (layoutContent.includes('CriticalCssInliner')) {
    console.log('CriticalCssInliner already exists in layout.tsx, updating...');
    
    const updatedContent = layoutContent.replace(
      /import\s+CriticalCssInliner\s+from\s+['"]@\/components\/CriticalCssInliner['"];?/,
      `// Critical CSS v${hash} (inlined at build time)`
    ).replace(
      /<CriticalCssInliner\s*\/?>/,
      inlineHead
    );
    
    fs.writeFileSync(layoutPath, updatedContent);
    console.log(`Layout.tsx updated with inlined critical CSS (hash: ${hash})`);
  } else {
    console.log('Adding critical CSS inline to layout.tsx...');
    
    const updatedContent = layoutContent.replace(
      /<html\s+lang="zh-CN"\s+suppressHydrationWarning>/,
      `<html lang="zh-CN" suppressHydrationWarning>
      <head>
        ${inlineHead}
      </head>`
    );
    
    fs.writeFileSync(layoutPath, updatedContent);
    console.log(`Critical CSS added to layout.tsx (hash: ${hash})`);
  }
}

inlineCriticalCSS();