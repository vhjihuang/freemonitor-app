const nextConfig = {
  reactStrictMode: true,
  swcMinify: true,
  compress: true,
  output: process.env.RENDER_STATIC ? 'export' : undefined,
  poweredByHeader: false,
  
  images: {
    domains: ['localhost', 'freemonitor.local'],
    unoptimized: true,
    formats: ['image/avif', 'image/webp'],
    deviceSizes: [640, 750, 828, 1080, 1200, 1920, 2048, 3840],
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 384],
  },
  
  trailingSlash: false,
  distDir: process.env.RENDER_STATIC ? 'out' : '.next',
  
  experimental: {
    optimizeCss: true,
    optimizePackageImports: [
      '@radix-ui/react-icons', 
      'lucide-react',
      'recharts',
      'date-fns'
    ],
    optimizeServerReact: true,
    scrollRestoration: true,
  },
  
  modularizeImports: {
    '@radix-ui/react-icons': {
      transform: '@radix-ui/react-icons/{{member}}',
      skipDefaultConversion: true,
    },
    lodash: {
      transform: 'lodash/{{member}}',
    },
  },

  compiler: {
  },
  
  webpack: (config, { buildId, dev, isServer, defaultLoaders, webpack }) => {
    config.performance = {
      maxAssetSize: 500000,
      maxEntrypointSize: 1000000,
      hints: process.env.NODE_ENV === 'production' ? 'warning' : false,
    };
    
    return config;
  },
  
  async headers() {
    return [
      {
        source: '/_next/static/:path*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=31536000, immutable',
          },
        ],
      },
      {
        source: '/_next/image/:path*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=31536000, immutable',
          },
        ],
      },
      {
        source: '/images/:path*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=86400',
          },
        ],
      },
      {
        source: '/(.*)',
        headers: [
          {
            key: 'X-DNS-Prefetch-Control',
            value: 'on',
          },
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=63072000; includeSubDomains; preload',
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'X-Frame-Options',
            value: 'SAMEORIGIN',
          },
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin',
          },
        ],
      },
    ];
  },
  
};

module.exports = nextConfig;