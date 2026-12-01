'use client';

import { useEffect, useState } from 'react';

export default function CriticalCssInliner() {
  const [criticalCss, setCriticalCss] = useState<string>('');
  const [isLoaded, setIsLoaded] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const loadCriticalCss = async () => {
      try {
        const response = await fetch('/critical.css');
        
        if (!response.ok) {
          const fallbackResponse = await fetch('/critical.min.css');
          
          if (!fallbackResponse.ok) {
            throw new Error('Failed to load critical CSS');
          }
          
          const css = await fallbackResponse.text();
          setCriticalCss(css);
          setIsLoaded(true);
          return;
        }
        
        const css = await response.text();
        setCriticalCss(css);
        setIsLoaded(true);
      } catch (err) {
        console.error('Error loading critical CSS:', err);
        setError(err instanceof Error ? err.message : 'Failed to load critical CSS');
        setIsLoaded(false);
      }
    };

    if (process.env.NODE_ENV === 'production') {
      loadCriticalCss();
    } else {
      setCriticalCss(`
        :root {
          --background: 0 0% 100%;
          --foreground: 222.2 84% 4.9%;
        }
        
        html, body {
          height: 100%;
          margin: 0;
          padding: 0;
        }
        
        body {
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
          background-color: hsl(var(--background));
          color: hsl(var(--foreground));
        }
        
        .h-screen {
          height: 100vh;
        }
        
        .min-h-screen {
          min-height: 100vh;
        }
        
        .flex {
          display: flex;
        }
        
        .items-center {
          align-items: center;
        }
        
        .justify-center {
          justify-content: center;
        }
        
        .text-center {
          text-align: center;
        }
        
        .p-4 {
          padding: 1rem;
        }
        
        .bg-background {
          background-color: hsl(var(--background));
        }
        
        .text-foreground {
          color: hsl(var(--foreground));
        }
      `);
      setIsLoaded(true);
    }
  }, []);

  if (!isLoaded && !error) {
    return null;
  }

  if (error) {
    return (
      <style
        dangerouslySetInnerHTML={{
          __html: `
            :root {
              --background: 0 0% 100%;
              --foreground: 222.2 84% 4.9%;
            }
            
            html, body {
              height: 100%;
              margin: 0;
              padding: 0;
            }
            
            body {
              font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
              background-color: hsl(var(--background));
              color: hsl(var(--foreground));
            }
            
            .h-screen {
              height: 100vh;
            }
            
            .min-h-screen {
              min-height: 100vh;
            }
            
            .flex {
              display: flex;
            }
            
            .items-center {
              align-items: center;
            }
            
            .justify-center {
              justify-content: center;
            }
          `
        }}
      />
    );
  }

  return (
    <style
      dangerouslySetInnerHTML={{
        __html: criticalCss
      }}
    />
  );
}