import TeachingApp from "./teaching-app";

// The address the browser calls is the backend URL from the environment
// (NEXT_PUBLIC_API_URL), so I work with that address directly instead of
// going through the Next.js proxy.
//
// `instant = false` allows this route to block on the request instead of
// requiring a Suspense boundary.
export const instant = false;

export default function Home() {
  return <TeachingApp apiAddress={process.env.NEXT_PUBLIC_API_URL ?? ""} />;
}
