'use client';

import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Monitor, Server, Shield, Zap, BarChart3, Bell, Cpu } from 'lucide-react';
import { Navbar } from '@/components/navbar';

export default function Home() {
  const router = useRouter();

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <div className="flex-grow">
        <section className="py-20 bg-background border-b border-border">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center">
              <h1 className="text-4xl md:text-6xl font-extrabold text-foreground mb-6">
                现代设备监控平台
              </h1>
              <p className="text-xl text-muted-foreground max-w-3xl mx-auto mb-10">
                实时监控服务器、网络设备和 IoT 设备的状态，确保您的基础设施稳定运行。
              </p>
              <div className="flex flex-col sm:flex-row justify-center gap-4">
                <Button 
                  size="lg" 
                  onClick={() => router.push('/register')}
                  className="text-lg px-8 py-6"
                >
                  立即开始
                </Button>
                <Button 
                  size="lg" 
                  variant="outline" 
                  onClick={() => router.push('/login')}
                  className="text-lg px-8 py-6 text-foreground border-foreground hover:bg-accent"
                >
                  登录账户
                </Button>
              </div>
            </div>
          </div>
        </section>

        <section className="py-16 bg-background border-b border-border">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center mb-16">
              <h2 className="text-3xl font-bold text-foreground mb-4">
                为什么选择 FreeMonitor
              </h2>
              <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
                专为现代基础设施设计的监控解决方案
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              <div className="bg-muted rounded-lg p-8 hover:shadow-md transition-shadow">
                <div className="bg-info/10 w-12 h-12 rounded-lg flex items-center justify-center mb-6">
                  <Server className="h-6 w-6 text-info" />
                </div>
                <h3 className="text-xl font-semibold mb-3 text-foreground">全面设备监控</h3>
                <p className="text-muted-foreground">
                  实时监控服务器、路由器、IoT设备等各类设备的运行状态和性能指标。
                </p>
              </div>
              <div className="bg-muted rounded-lg p-8 hover:shadow-md transition-shadow">
                <div className="bg-info/10 w-12 h-12 rounded-lg flex items-center justify-center mb-6">
                  <Bell className="h-6 w-6 text-info" />
                </div>
                <h3 className="text-xl font-semibold mb-3 text-foreground">智能告警</h3>
                <p className="text-muted-foreground">
                  当设备出现异常时立即发送告警通知，支持多种通知渠道，帮助您快速响应问题。
                </p>
              </div>
              <div className="bg-muted rounded-lg p-8 hover:shadow-md transition-shadow">
                <div className="bg-info/10 w-12 h-12 rounded-lg flex items-center justify-center mb-6">
                  <Shield className="h-6 w-6 text-info" />
                </div>
                <h3 className="text-xl font-semibold mb-3 text-foreground">安全保障</h3>
                <p className="text-muted-foreground">
                  采用会话认证和加密传输，确保您的数据安全和隐私保护。
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="py-20 bg-muted border-y border-border">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="lg:text-center mb-16">
              <h2 className="text-3xl font-bold text-foreground mb-4">
                直观的仪表板
              </h2>
              <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
                一目了然地查看所有关键指标和设备状态
              </p>
            </div>
            <div className="bg-card rounded-xl shadow-lg p-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
                <div className="bg-info/10 rounded-lg p-6">
                  <div className="flex items-center">
                    <Cpu className="h-8 w-8 text-info mr-3" />
                    <div>
                      <p className="text-sm text-muted-foreground">CPU 使用率</p>
                      <p className="text-2xl font-bold text-foreground">42%</p>
                    </div>
                  </div>
                </div>
                <div className="bg-info/10 rounded-lg p-6">
                  <div className="flex items-center">
                    <BarChart3 className="h-8 w-8 text-info mr-3" />
                    <div>
                      <p className="text-sm text-muted-foreground">内存使用</p>
                      <p className="text-2xl font-bold text-foreground">6.2 GB</p>
                    </div>
                  </div>
                </div>
                <div className="bg-info/10 rounded-lg p-6">
                  <div className="flex items-center">
                    <Zap className="h-8 w-8 text-info mr-3" />
                    <div>
                      <p className="text-sm text-muted-foreground">在线设备</p>
                      <p className="text-2xl font-bold text-foreground">24/25</p>
                    </div>
                  </div>
                </div>
              </div>
              <div className="bg-muted rounded-lg h-64 flex items-center justify-center">
                <p className="text-muted-foreground">图表占位符</p>
              </div>
            </div>
          </div>
        </section>

        <section className="py-20 bg-gradient-to-r from-[hsl(var(--surface-invert-accent-start))] to-[hsl(var(--surface-invert-accent))] text-surface-invert-foreground">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
            <h2 className="text-3xl md:text-4xl font-bold mb-6">
              开始监控您的设备
            </h2>
            <p className="text-xl mb-10 max-w-2xl mx-auto">
              加入数千名使用FreeMonitor的专业用户，提升您的基础设施可靠性
            </p>
            <Button 
              size="lg" 
              variant="secondary" 
              onClick={() => router.push('/register')}
              className="text-lg px-8 py-6 bg-surface-invert-foreground text-info hover:bg-surface-invert-foreground/90"
            >
              免费注册
            </Button>
          </div>
        </section>

        <footer className="py-12 bg-surface-invert text-surface-invert-muted">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
            <div className="flex justify-center mb-6">
              <Monitor className="h-8 w-8 text-surface-invert-link mr-2" />
              <span className="text-2xl font-bold text-surface-invert-foreground">FreeMonitor</span>
            </div>
            <p className="mb-4">
              现代设备监控平台，为您的基础设施提供可靠保障
            </p>
            <p className="text-sm">
              © {new Date().getFullYear()} FreeMonitor. 保留所有权利。
            </p>
          </div>
        </footer>
      </div>
    </div>
  );
}