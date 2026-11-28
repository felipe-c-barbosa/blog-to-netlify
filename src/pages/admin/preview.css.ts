// CSS do preview do Decap: o mesmo global.css do site, para o preview ficar igual à página publicada.
import css from '../../styles/global.css?raw';

export function GET() {
  const fonts = "@import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;600;700;800&family=Source+Serif+4:ital,opsz,wght@0,8..60,400;0,8..60,600;1,8..60,400&family=JetBrains+Mono&display=swap');\n";
  return new Response(fonts + css + '\nbody { padding: 24px 0; }\n', { headers: { 'Content-Type': 'text/css; charset=utf-8' } });
}
