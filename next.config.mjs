/** @type {import('next').NextConfig} */
const nextConfig = {
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    unoptimized: true,
  },
  // experimental 안이 아니라, 여기에 바로 작성합니다.
  allowedDevOrigins: ['172.29.11.59'],
}

export default nextConfig
