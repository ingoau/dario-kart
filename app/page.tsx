import { gameScreen } from '../public/ui.js'

export default function Page() {
  return (
    <>
      <main dangerouslySetInnerHTML={{ __html: gameScreen('/') }} />
      <script type="module" src="/game.js" />
    </>
  )
}
