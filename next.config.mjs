import withFlowbiteReact from "flowbite-react/plugin/nextjs";

const remotePatterns = [
	{
		protocol: "https",
		hostname: "res.cloudinary.com",
		pathname: "/**",
	},
];

if (process.env.R2_PUBLIC_BASE_URL) {
	const r2PublicUrl = new URL(process.env.R2_PUBLIC_BASE_URL);
	remotePatterns.push({
		protocol: r2PublicUrl.protocol.slice(0, -1),
		hostname: r2PublicUrl.hostname,
		pathname: `${r2PublicUrl.pathname.replace(/\/$/, "")}/**`,
	});
}

/** @type {import('next').NextConfig} */
const nextConfig = {
	images: {
		remotePatterns,
	},
	experimental: {
		serverActions: {
			bodySizeLimit: "20mb",
		},
	},
};

export default withFlowbiteReact(nextConfig);