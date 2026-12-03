// Turns a student's App Buddy into a picture the arcade games can draw on a canvas.
import { createElement } from 'react'
import { Buddy } from '../components/Buddy'

const XMLNS = 'http://www.w3.org/2000/svg'

function load(src: string, size: number): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image(size, size)
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('image failed'))
    img.src = src
  })
}

const dataUrl = (svg: string) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)

/** A plain coloured circle with a face, used when the Buddy cannot be drawn. */
function plainCircle(size: number): string {
  return (
    `<svg xmlns="${XMLNS}" width="${size}" height="${size}" viewBox="0 0 120 120">` +
    `<circle cx="60" cy="60" r="52" fill="#2f6bff" stroke="#1b2350" stroke-width="6"/>` +
    `<circle cx="44" cy="52" r="6" fill="#1b2350"/><circle cx="76" cy="52" r="6" fill="#1b2350"/>` +
    `<path d="M42,74 Q60,90 78,74" fill="none" stroke="#1b2350" stroke-width="6" stroke-linecap="round"/></svg>`
  )
}

/** The Buddy as an SVG string that works alone (Buddy uses only inline colours, so nothing else is needed). */
export async function buddySvg(avatar: Record<string, string>, size = 128): Promise<string> {
  const { renderToStaticMarkup } = await import('react-dom/server')
  let svg = renderToStaticMarkup(createElement(Buddy, { avatar, size }))
  // A standalone SVG image needs the namespace; React leaves it out for inline SVG.
  if (!/^<svg[^>]*\sxmlns=/.test(svg)) svg = svg.replace(/^<svg/, `<svg xmlns="${XMLNS}"`)
  // Make sure the size is explicit (some browsers draw a size-less SVG image as 0×0 on canvas).
  if (!/^<svg[^>]*\swidth=/.test(svg)) svg = svg.replace(/^<svg/, `<svg width="${size}" height="${size}"`)
  return svg
}

/** Draw the Buddy and give it back as a loaded image, ready for ctx.drawImage. */
export async function buddyImage(avatar: Record<string, string>, size = 128): Promise<HTMLImageElement> {
  try {
    return await load(dataUrl(await buddySvg(avatar, size)), size)
  } catch {
    try {
      return await load(dataUrl(plainCircle(size)), size)
    } catch {
      // Last resort (never seen in practice): an empty image still satisfies drawImage's type.
      return new Image(size, size)
    }
  }
}
