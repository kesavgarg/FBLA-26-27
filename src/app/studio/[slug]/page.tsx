import { notFound } from "next/navigation";
import { PRODUCT_RENDERS } from "@/lib/product-renders";
import { StudioCanvas } from "./studio-canvas";

export const metadata = { title: "Product studio", robots: { index: false } };

/**
 * Development-only page used to render product pictures:
 *   node --env-file=.env.local presentation/tools/render-products.mjs
 * It 404s on the live site.
 */
export default async function StudioPage({
  params,
}: PageProps<"/studio/[slug]">) {
  const { slug } = await params;
  if (process.env.NODE_ENV === "production" || !PRODUCT_RENDERS[slug])
    notFound();
  return (
    <div className="grid min-h-screen place-items-center bg-white">
      <StudioCanvas slug={slug} />
    </div>
  );
}
