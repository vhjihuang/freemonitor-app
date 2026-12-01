import tailwindcss from 'tailwindcss';
import autoprefixer from 'autoprefixer';
import { fileURLToPath } from 'url';
import path from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function criticalCssPlugin(options = {}) {
  const {
    paths = [],
    output = '.next/critical.css',
    threshold = 14,
    debug = false
  } = options;

  return {
    postcssPlugin: 'critical-css-extractor',
    Once(root, { result }) {
      if (process.env.NODE_ENV !== 'production') {
        return;
      }

      const cssSize = root.toString().length / 1024;
      if (cssSize < threshold) {
        if (debug) console.log(`CSS size (${cssSize.toFixed(2)}KB) is below threshold (${threshold}KB). Skipping extraction.`);
        return;
      }

      if (debug) console.log(`Extracting critical CSS from ${cssSize.toFixed(2)}KB CSS file...`);
      
      const criticalCss = extractCriticalStyles(root);
      
      if (!criticalCss) {
        if (debug) console.log('No critical CSS could be extracted.');
        return;
      }
      
      const criticalCssSize = criticalCss.length / 1024;
      
      if (debug) console.log(`Critical CSS extracted: ${criticalCssSize.toFixed(2)}KB (${(criticalCssSize / cssSize * 100).toFixed(2)}% of total CSS)`);
      
      saveCriticalCss(criticalCss, output).catch(err => {
        console.error('Error saving critical CSS:', err);
      });
    }
  };
}

function extractCriticalStyles(root) {
  const criticalSelectors = new Set([
    'html', 'body', 'head',
    '.h-screen', '.min-h-screen', '.w-full', '.h-full',
    '.flex', '.grid', '.block', '.inline-block',
    '.items-center', '.justify-center', '.justify-between',
    '.text-center', '.text-left', '.text-right',
    '.font-bold', '.font-medium', '.font-normal',
    '.text-sm', '.text-base', '.text-lg', '.text-xl', '.text-2xl', '.text-3xl',
    '.p-2', '.p-4', '.p-6', '.p-8',
    '.m-2', '.m-4', '.m-6', '.m-8',
    '.rounded', '.rounded-lg', '.rounded-full',
    '.border', '.border-t', '.border-b', '.border-l', '.border-r',
    '.animate-spin', '.animate-pulse', '.animate-bounce',
    '.bg-background', '.bg-primary', '.bg-secondary', '.bg-muted',
    '.text-foreground', '.text-primary-foreground', '.text-muted-foreground',
  ]);
  
  const criticalRoot = root.clone();
  const criticalRules = [];
  
  root.walkRules(rule => {
    const selector = rule.selector;
    
    const isCritical = Array.from(criticalSelectors).some(criticalSel => {
      if (selector.includes(',')) {
        return selector.split(',').some(sel => matchesSelector(sel.trim(), criticalSel));
      }
      return matchesSelector(selector, criticalSel);
    });
    
    if (isCritical) {
      criticalRules.push(rule);
    }
  });
  
  if (criticalRules.length === 0) {
    root.walkRules(rule => {
      const selector = rule.selector;
      if (/^(html|body|head|div|span|p|h1|h2|h3|h4|h5|h6|a|button|input|form|img)$/.test(selector)) {
        criticalRules.push(rule);
      }
    });
  }
  
  if (criticalRules.length === 0) {
    return null;
  }
  
  let criticalCss = '';
  
  root.walkAtRules('variable', atRule => {
    criticalCss += atRule.toString() + '\n';
  });
  
  criticalRules.forEach(rule => {
    criticalCss += rule.toString() + '\n';
  });
  
  return criticalCss;
}

function matchesSelector(selector, criticalSel) {
  selector = selector.replace(/[>+~\s]/g, ' ').trim();
  criticalSel = criticalSel.replace(/[>+~\s]/g, ' ').trim();
  
  if (selector === criticalSel) return true;
  
  if (selector.startsWith('.') && criticalSel.startsWith('.')) {
    return selector === criticalSel;
  }
  
  if (criticalSel.includes('*')) {
    const regex = new RegExp('^' + criticalSel.replace(/\*/g, '.*') + '$');
    return regex.test(selector);
  }
  
  return false;
}

async function saveCriticalCss(criticalCss, outputPath) {
  try {
    const { writeFile, mkdir } = await import('fs/promises');
    const { dirname } = await import('path');
    
    await mkdir(dirname(outputPath), { recursive: true });
    
    await writeFile(outputPath, criticalCss);
    
    console.log(`Critical CSS saved to ${outputPath}`);
  } catch (error) {
    console.error('Error saving critical CSS:', error);
    throw error;
  }
}

export default {
  plugins: [
    tailwindcss(),
    autoprefixer(),
    criticalCssPlugin({
      paths: ['./src/app/**/*.{html,tsx}', './src/components/**/*.{html,tsx}'],
      output: './public/critical.css',
      threshold: 10,
      debug: process.env.NODE_ENV !== 'production'
    }),
  ],
};