"""Puts the fonts inside the mockup page so it's a single file."""
import base64, pathlib
here = pathlib.Path(__file__).parent
fonts = here.parents[2] / "web/node_modules"
css = ""
for family, path, weight in [
    ("Bricolage Grotesque", "@fontsource-variable/bricolage-grotesque/files/bricolage-grotesque-latin-standard-normal.woff2", "200 800; font-stretch: 75% 100%"),
    ("Barlow", "@fontsource/barlow/files/barlow-latin-500-normal.woff2", "500"),
    ("Barlow", "@fontsource/barlow/files/barlow-latin-600-normal.woff2", "600"),
]:
    data = base64.b64encode((fonts / path).read_bytes()).decode()
    css += f'@font-face{{font-family:"{family}";font-weight:{weight};src:url(data:font/woff2;base64,{data}) format("woff2")}}\n'
(here / "index.html").write_text((here / "src.html").read_text().replace("/*FONTS*/", css))
