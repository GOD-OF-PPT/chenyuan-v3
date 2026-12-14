"""Original ink-and-mineral-colour actors, hand-drawn vector layers.
Rebuild with Python 3, Pillow 11.2.1 and resvg-py 0.5.0. No source bitmaps or fonts.
"""
import io, json, math, random, re, sys
from pathlib import Path
from PIL import Image, ImageChops
import resvg_py

ROOT = Path(__file__).resolve().parents[1] / 'src'
OUT = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / 'assets' / 'actors'
OUT.mkdir(parents=True, exist_ok=True)
JS = ROOT / 'runtime' / 'actor-motion.js'
parts, brush, paintings = {}, [], {}
COLORS = dict(ink='101c27', cream='fff7dd', line='edc676', white='f5ffff', bright='b9fff0')
washes = {
    'paper':'fffee9 eceddc bbcec6 718e90',
    'mint':'f4ffeb a6e5ce 61b5a3 316e6c',
    'ocean':'377976 174c54 0d3440 091e2a',
    'jade':'99ffff 3cbcb1 147f83 175263',
    'blue':'e1efff 8fb1ce 325a89 15294e',
    'lapis':'456c99 213c61 182844 111e33',
    'gold':'ffffcf f4d27e b67d3c f3c174 6d4227',
    'red':'ff8550 e4442c 95152a 531d30',
    'black':'334453 152537 0d1421 090f18',
    'mist':'f5fff7 c5e2f4 a7ccc9 6196b0',
    'skin':'fff4ce fddcb0 e99977 a6604e',
    'purple':'baaaf3 8e68b1 463263 2b2442',
    'plum':'835778 583453 31233c 211936',
    'clay':'f8c476 eb8955 ab4535 391e26',
    'metal':'9cbbb2 54747b 263e50 192838',
    'bone':'fff1bb deccae 9e825e 544644',
    'ember':'fff5a6 fca939 e44725 86102e',
}
def grad(k, colors):
    colors = colors.split()
    stops = ''.join(f'<stop offset="{i/(len(colors)-1)}" stop-color="#{c}"/>' for i,c in enumerate(colors))
    return f'<linearGradient id="{k}" x1="0" y1="0" x2="0.8" y2="1">{stops}</linearGradient>'

defs = ''.join(grad(k,v) for k,v in washes.items())
def fill(c):
    if not c: return 'none'
    if c in washes: return f'url(#{c})'
    return '#'+COLORS.get(c,c)

def p(color, d, edge='ink', w=1.55):
    brush.append(f'<path fill="{fill(color)}" stroke="{fill(edge)}" stroke-width="{w}" d="{d}"/>')

def l(color, d, w=1):
    p(None,d,color,w)

def e(color,x,y,rx,ry=None,edge=None,w=1):
    brush.append(f'<ellipse cx="{x}" cy="{y}" rx="{rx}" ry="{ry or rx}" fill="{fill(color)}" stroke="{fill(edge)}" stroke-width="{w}"/>')

def group(transform):
    brush.append(f'<g transform="{transform}">')
def end():
    brush.append('</g>')
def layer(name):
    parts[name]=''.join(brush)
    brush.clear()

def raster(d,box,sz):
    svg=f'<svg xmlns="http://www.w3.org/2000/svg" width="{sz[0]}" height="{sz[1]}" viewBox="{box}" stroke-linejoin="round" stroke-linecap="round"><defs>{defs}</defs>{d}</svg>'
    data=resvg_py.svg_to_bytes(svg_string=svg,zoom=2,skip_system_fonts=True)
    im=Image.open(io.BytesIO(data)).convert("RGBA").resize(sz,Image.Resampling.LANCZOS)
    # Deterministic faint paper tooth survives close-ups. Preserve alpha,
    # so downsampled edges composite cleanly against light and dark arenas.
    noise=Image.frombytes('L',sz,random.Random(704).randbytes(sz[0]*sz[1]))
    tooth=noise.point(lambda n: 128 + (n-126)//13).convert('RGB')
    rgba=ImageChops.add(im.convert('RGB'),tooth,offset=-128)
    rgba.putalpha(im.getchannel('A'))
    return rgba

def save(name, layers, box="0 0 320 320", sz=(360,360), colors=None):
    svg = ''.join(parts[k] for k in layers.split())
    if colors:
        for a,b in colors.items(): svg=svg.replace(f'url(#{a})', f'url(#{b})')
    paintings[name]=svg
    im=raster(svg,box,sz)
    im.save(OUT/(name+'.webp'),quality=94,method=5)

def gem(x,y,r,c='jade'):
    group(f'translate({x} {y}) scale({r/10})')
    p('gold','M0 -13 L9 0 0 13 -9 0Z')
    p(c,'M0 -8 L5 0 0 8 -5 0Z','ink',0.8)
    l('white','M-2 0L0 -5',1.5)
    end()

def bloom(x,y,r):
    group(f'translate({x} {y}) scale({r/10})')
    for i in range(5):
        group(f'rotate({72*i})')
        p('gold','M0 1Q-9 -12 0 -10Q9 -10 0 1Z','854d26',0.9)
        l('cream','M0 -8L0 -5')
        end()
    e('red',0,0,3.4,edge='cream')
    end()

def cloud(x,y,s,angle=0,colour='line'):
    group(f'translate({x} {y}) rotate({angle}) scale({s})')
    l(colour,'M-27 5Q-17 4 -12 -2C-4 -18 14 -2 3 0Q-1 0 1 -3M-9 1C-4 -9 -1 6 8 1C23 -9 25 5 16 4M-12 5Q-3 3 5 6L30 6M-6 10L20 10',1.35)
    end()

def stroke_eye(x,y,mirrored=False,fem=False):
    group(f'translate({x} {y}) scale({-0.60 if mirrored else 1} 1)')
    p('fff6d8','M-6 -1Q-1 -3 5 -0.3 Q3 4 -4 1Z',None)
    e('ink',1,0,2.1,2.5)
    e('a17658',1.2,1.4,1.3,.65)
    e('white',0.3,-0.4,0.7)
    p('24182a','M-9 -4 Q-3 -1 0 -2Q3 -2 6 0Q2 -1 -4 0L-6 -0.7L-9 -4Z',None)
    if fem:
        p('462034','M-10 -2 Q-5 0 -3 0L-4 -1L-10 -2Z',None)
        l('512133','M-5 -1L-7 -3',0.7)
        l('6b3731','M-6 -4Q-2 -7 6 -4',1.0)
    else:
        p('28191d','M-10 -7L5 -3Q8 -4 2 -6Z',None)
    end()

def head(kind):
    lady=kind=='shen'
    sage=kind in ('lu','yan')
    hair='mist' if kind=='yan' else 'black'
    shine='fff4d2' if kind=='yan' else '728296'
    if kind=='player':
        p(hair,'M161 25Q151 -5 130 18C109 32 109 82 51 69Q83 86 105 68Q77 95 39 88C81 106 126 76 138 42L138 57Q143 50 149 33Z')
        l(shine,'M151 15C111 13 138 80 60 77 M140 24C122 67 87 98 30 84')
        p('red','M153 16 C122 4 102 53 61 38Q33 27 18 42C52 29 84 87 140 28L154 23Z','652435',1)
        l('ffad6b','M43 35C83 53 103 45 128 28')
        p('red','M145 22C127 58 87 22 60 70C92 39 134 79 150 23Z','5d222d',1)
        l('e3b76b','M143 19L140 33M139 18L136 32',2.2)
        if 'ribbon' not in parts:
            layer('ribbon')
    else:
        p(hair,'M156 15C126 29 148 71 112 89Q146 90 160 58L148 102Q174 90 182 52L193 68Q201 32 186 17Z')
        l(shine,'M159 17Q144 83 117 90M155 28C150 86 141 71 139 92')
        if kind!='pei':
            e(hair,159,13,14,11,'ink',1.5)
            l(shine,'M149 10Q154 1 166 8M146 12Q157 24 166 10')
            p('gold','M141 12L160 17L175 6L172 19Z')
        else:
            p('black','M142 33C117 31 116 63 76 54Q98 73 123 54C89 95 49 51 27 88C68 67 88 113 146 60Z')
            l(shine,'M144 29 Q118 76 85 57M141 43Q112 93 53 78')
    p('skin','M150 39L158 37L181 40L180 62L186 66L166 81L145 64L152 55Z')
    p('a55445','M154 46L180 60L171 67L153 57Z',None)
    p('skin','M148 35Q147 12 171 12Q195 10 194 34L194 40L195 44L193 45L192 52Q189 58 183 61Q178 62 163 53Q154 51 151 41Z','4d2727',1.05)
    p('ffe9be','M168 30Q178 21 191 27L193 39L194 44L191 44L189 52Q187 56 181 59Q174 57 169 51Q173 49 166 47Z',None)
    p('d68467','M187 38L187 44L191 45L185 46Z',None)
    l('7f3836','M186 46L188 46M180 51Q184 49 189 50',0.84)
    l('d8977a','M175 43L181 42M182 53L185 53',0.65)
    if lady:
        p('bc4246','M180 50Q186 48 191 50Q186 55 180 50Z',None)
        l('ffecce','M184 51L187 51',0.65)
        e('d3332c',186,30,0.85,1.25)
    stroke_eye(177,38,False,lady)
    stroke_eye(192,37,True,lady)
    p(hair,'M146 49C128 29 151 6 173 8Q199 7 202 36L194 31L188 22Q170 38 154 34Q173 30 174 22Q167 35 161 37Q164 43 168 53Q159 51 156 44Q153 50 147 63L150 44Z')
    l(shine,'M144 32Q156 13 176 14M148 35Q162 35 177 20M185 14L197 25M151 24L157 21',0.95)
    p('skin','M157 39Q149 33 151 42Q154 50 159 46','683a35',0.9)
    if kind in ('player','pei'):
        p('black','M187 14Q188 29 173 45L183 25Q166 35 164 61Q159 47 168 32L156 39Q163 23 187 14Z',None)
        l(shine,'M184 17Q164 30 164 49',0.9)
        p('black','M149 43C144 88 122 70 109 96Q159 75 153 39Z','13202d',0.9)
        l('gold','M139 13L164 22M143 6L155 15',2.6)
        gem(151,18,5,'red' if kind=='player' else 'jade')
    if kind=='pei':
        p('black','M143 26L171 17L201 15L189 20Q171 51 167 56L175 31L157 47L164 35Z',None)
        l('8298b3','M160 28L189 20L171 38M142 23L159 21',1)
        l('b45841','M178 33L180 40L179 46',1)
    if sage:
        p(hair,'M172 52Q184 58 194 51Q191 71 165 85Q179 68 172 52Z')
        l(shine,'M176 57Q185 64 172 78M188 55Q179 69 175 78')
        l('gold','M135 21L186 10',2.2)
        gem(157,16,6)
        if kind=='yan':
            p(hair,'M152 49Q166 76 195 50Q183 86 151 90L166 76Q153 70 152 49Z')
            l('cream','M158 85Q184 71 183 66M169 76L177 65M145 22Q176 13 190 18')
            l('966049','M173 43L167 42M181 45L178 47M178 29L190 28',0.75)
            l('mist','M173 32L183 35M189 34L195 31',2.2)
        else:
            p('black','M155 40L165 60L155 54L151 41Z M190 13L171 32L198 25Z',None)
            l('gold','M151 46L153 56',1.4)
    if lady:
        p('black','M165 21Q151 54 168 73Q162 52 165 21Z',None)
        for x,y,r in [(146,27,10),(156,19,6),(139,19,4)]: bloom(x,y,r)
        l('line','M152 46L150 67M143 31Q141 44 138 48')
        gem(150,61,3.6)
        e('gold',152,46,2.6)
        e('cream',138,49,2)

# Changqing robe, split hem, robe tails, windblown cuffs and boots.
def bodice(robe='paper', trim='ocean'):
    p(robe,'M132 63L153 49L178 65L191 58L210 70L202 115L208 141Q185 156 127 135L142 113L124 82Z')
    p(trim,'M125 68L147 53L182 95L151 123Q145 92 125 68Z')
    p(robe,'M150 52L172 79L182 64L201 76L190 123H153L161 88Z')
    p(trim,'M180 58L197 65L152 121L135 117Q171 85 180 58Z')
    l('line','M183 65Q170 93 143 115M151 59L168 84M127 81L139 72L157 93',1.8)
    l('46716e','M188 101L200 82L194 99M171 115L181 106',1.2)
    p('black','M137 111L201 119L200 134Q162 127 135 131Z')
    l('gold','M137 113L200 120M138 128L197 131',2)
    p('gold','M149 122L185 111L181 117L204 124L184 128L185 134Z')
    gem(180,122,10)
    l('line','M193 132Q180 160 163 144L158 125')
    e('red',175,150,3.6)
def boots():
    p('black','M87 254L121 253L114 294Q88 312 62 305Q60 299 79 293Z')
    p('metal','M89 270L113 284L92 282L83 297L67 301L83 291Z',None)
    l('line','M88 274L112 279M66 304L85 303L112 291',2)
    layer('heel')
    p('black','M225 253H252L263 296L286 308Q285 317 243 311L241 292Z')
    p('metal','M230 270L257 265L250 280L258 301L281 309L254 306L235 277Z',None)
    l('line','M232 282L255 275M249 310L283 312M263 296L251 302',1.7)
    layer('toe')
boots()
head('player')
layer('face')
bodice()
layer('breast')
p('ocean','M143 122Q108 203 79 260Q103 288 145 277L171 205L165 297Q213 277 252 272L229 215L189 127Z')
p('black','M181 157L149 266L135 267L160 203L99 269Q130 201 141 160Z',None)
l('gold','M85 253Q117 273 146 262M169 281Q222 273 244 256M162 146L124 253',2)
layer('coat')
p('ocean','M157 119Q100 210 12 202L42 226L25 241Q83 236 147 181Z')
l('line','M149 145Q105 222 30 210M43 229L64 227L58 221',2)
p('paper','M154 119Q109 211 22 257Q75 243 107 278Q135 268 177 125Z')
p('88aead','M153 142Q104 229 49 250Q127 231 164 134L124 228Q155 194 167 133Z',None)
p('ocean','M151 130Q104 206 66 219Q144 193 159 131Z',None)
p('ocean','M44 244L31 252Q74 247 109 278L120 256Q89 234 57 239Z',None)
l('gold','M43 245Q91 236 113 263L126 240M136 161C108 193 87 213 67 220',2)
l('line','M70 242L72 249L91 249L107 262L104 250L110 254M96 235Q118 228 115 213Q91 224 96 235')
gem(92,246,6)
p('red','M151 127Q114 178 43 163Q77 176 96 173Q60 202 26 188Q113 217 160 129Z','662a30',1)
l('fca66f','M152 131Q92 201 36 190')
cloud(97,224,.82,-23,'739c9b')
cloud(124,208,.52,-34,'739c9b')
l('paper','M135 170Q105 230 69 234M133 202L116 249',1.8)
layer('tail')
p('paper','M175 127Q191 217 173 282Q224 265 272 277Q269 236 199 131Z')
p('98b7b0','M185 173Q208 248 262 255Q207 221 193 157L213 195Z',None)
p('ocean','M198 122Q226 179 291 187L277 173L311 177Q237 161 200 114Z')
p('ocean','M179 255Q191 246 221 254Q241 260 268 253L274 278Q238 265 173 282Z')
l('gold','M182 260Q202 251 221 259Q251 266 270 257M184 271L209 259L218 263L226 260L238 268M211 137Q257 175 296 176',2)
p('paper','M173 134L180 138Q223 225 258 222Q218 220 180 164L187 214Z')
gem(201,260,6,'red')
cloud(230,239,.65,12,'62837c')
cloud(213,219,.54,-4,'77978f')
l('white','M186 191Q197 220 189 235M193 239L190 244')
layer('skirt')
p('paper','M202 64Q240 67 247 107Q255 135 286 156Q256 155 220 134L210 101L190 92Z')
p('ocean','M203 73Q228 89 231 124L266 150L234 146L199 105Z')
l('line','M206 80Q227 103 226 126L250 143M199 89Q218 134 213 126',2)
p('skin','M221 92L217 76L219 69L225 67L225 46Q229 42 230 49L230 64L232 47Q235 43 236 50L235 75L229 88Z')
l('9c553e','M217 76L223 74L226 69L230 78M218 71L224 71M229 63L232 64')
p('black','M214 74L233 79L233 99L216 97Z')
l('gold','M215 77L231 81M222 85L228 89L218 91',2)
layer('call')
p('ocean','M146 66Q110 54 99 91L37 150L67 138L55 177L108 140L131 114L151 96Z')
p('paper','M140 65Q120 60 100 93L55 117L71 120Q51 131 31 169Q66 146 88 153Q103 138 130 128L129 94Z')
p('87a1a0','M124 87L83 131L107 117L81 144L119 127Z',None)
l('line','M137 68Q118 63 102 94L63 116M139 92Q122 127 83 147Q63 140 40 159',2)
p('black','M112 115L122 100Q136 111 150 123L139 142L113 132Z')
l('gold','M117 115L135 135L149 123M121 108L143 127',2)
gem(127,121,6,'red')
p('skin','M148 121L170 126L174 136L169 142L162 139L153 144L139 134Z')
l('8f5541','M155 132L168 141M152 139L160 143')
cloud(94,105,.53,-30,'658a88')
l('paper','M117 74Q115 88 91 95M125 90L115 107M49 148L71 133',1.7)
layer('sleeve')
hero='heel toe coat tail skirt call breast ribbon face sleeve'
save('actor_player_battle',hero)
save('char_player',hero,'106 -2 121 121',(384,384))
save('clone_yuqing_cyan',hero,colors={'paper':'mint','red':'jade','ocean':'blue'})
save('clone_shangqing_violet',hero,colors={'paper':'purple','red':'plum','ocean':'blue'})
save('actor_inner_demon',hero,colors={'paper':'plum','ocean':'red','gold':'ember'})


# Shen Qinghe with medicinal lotus, free strands and a floral hairpin.
group('translate(-43 4) scale(0.91)')
p('black','M156 26Q134 41 133 79Q125 121 48 122Q133 139 147 92L140 144Q172 93 154 46Z')
l('507188','M154 19C118 64 162 116 44 122M143 70Q144 152 70 144')
head('shen')
end()
layer('hair')
p('paper','M82 68L102 57L118 67L128 57L144 71Q151 103 138 122L148 171L80 160Q98 109 76 96Z')
p('mint','M91 65L113 88L133 59L141 69L106 117L80 83Z')
l('ocean','M95 63L111 85M133 65L101 118',2)
p('ocean','M89 112L138 114L143 139L91 143Z')
l('gold','M90 117L138 124M92 139L135 117',2)
bloom(116,125,10)
l('gold','M109 126L105 149L102 157M120 132L123 157')
layer('qing')
p('mint','M94 136Q67 185 21 204Q51 208 67 202L33 239L56 230Q27 266 57 290Q88 298 112 290Q174 309 203 281L196 259Q217 275 237 261L192 213L207 217Q147 163 138 130Z')
p('paper','M114 140Q104 245 58 288Q108 305 137 286L115 251L156 294L188 280Q144 256 127 137Z')
p('71b4a3','M112 164Q117 236 87 288Q114 282 113 248L131 285Q113 229 112 164',None)
p('ocean','M23 252Q47 243 61 226Q48 279 90 278L76 287Q5 271 38 249Z')
p('ocean','M152 208Q194 283 221 266L189 260L203 281L178 288L182 275Z')
l('line','M37 254Q40 284 109 282Q138 299 142 279M130 173Q175 272 207 260M35 226Q95 207 109 148',2)
l('paper','M56 199C-9 226 27 276 66 265M148 151C216 187 236 231 189 246',2)
p('paper','M94 139C61 219 71 267 19 281L62 265Q87 255 105 142Z')
p('black','M108 292L124 290Q124 309 146 307Q151 317 108 311Z')
l('line','M111 303L126 297')
for x,y,r in [(66,219,6),(67,251,8),(156,262,5),(171,273,9),(146,249,4)]:
    bloom(x,y,r)
layer('silk')
p('paper','M134 66Q155 72 169 116L217 175Q178 204 142 165L125 113Z')
p('mint','M144 119Q155 121 167 107L205 160L185 183Q147 166 144 119Z')
l('gold','M155 128Q163 163 205 173M155 147Q174 164 192 167',2)
p('skin','M147 106L149 91L160 86L174 82L179 84L159 99L160 108Z')
l('9e6552','M155 92L164 88L158 92M164 88L172 86')
p('ocean','M144 99L163 103L169 116L141 119Z')
l('line','M144 105L163 107',2)
for angle in [-67,-33,0,35,66]:
    group(f'translate(173 76) rotate({angle})')
    p('mint','M0 1Q-15 -14 0 -29Q12 -12 0 1Z','17676a',1.1)
    l('bright','M0 -3L-1 -24',1.3)
    end()
e('cream',171,67,6)
for x,y in [(161,42),(184,36),(192,49)]: e('bright',x,y,2)
layer('flower')
p('mint','M92 64Q74 59 62 105Q49 120 16 120L37 133Q29 161 8 188Q86 191 96 121L102 91Z')
p('paper','M99 80Q73 91 68 132Q47 169 20 178Q75 170 106 107Z')
p('ocean','M84 121L101 92L112 113L96 135Z')
l('gold','M14 184Q72 183 95 134L110 110M38 164Q68 170 90 120',2)
p('skin','M100 106L115 95L133 103L118 103L125 111L107 119Z')
l('9e6552','M114 102L112 105L122 109M110 108L118 113')
cloud(76,115,.46,-42,'518e88')
bloom(90,117,7)
layer('hand')
shen='silk qing hair flower hand'
save('actor_shen',shen,'0 0 255 320',(306,384))
save('char_shen',shen,'49 -1 120 120',(384,384))

# Seated meditation, without a plinth.
p('ocean','M133 128Q81 122 58 150Q28 223 161 231C303 234 305 165 238 143L189 128Z')
p('paper','M80 150L139 129L174 140L223 132L264 164Q205 154 218 176Q140 218 80 150Z')
p('mint','M179 146L146 159L119 201L174 175L233 154L249 176Z')
p('paper','M43 169Q69 145 133 174L238 214Q175 257 43 208L72 198Z')
p('paper','M277 159Q253 146 202 183L91 221L61 237L214 229Q267 212 277 159Z')
l('gold','M65 235Q182 232 250 199M210 208L250 169M57 173Q81 164 141 185',2)
cloud(120,185,.7,22,'62837c')
cloud(193,214,.8,-17,'62837c')
layer('kneel')
save('char_player_seated','kneel call breast ribbon face sleeve','4 -22 310 310')


# Pei Zhao's steel lamellar, sky-blue gauntlet and frost edge.
group('translate(-41 3) scale(0.96)')
bodice('blue','lapis')
head('pei')
end()
p('metal','M140 63L154 52L176 86L163 91L166 109L150 108Z')
l('line','M153 56L169 86L148 83M152 94L163 97')
p('black','M157 106L172 107L173 160L161 163Z')
p('skin','M160 161L172 152L178 168L164 173Z')
l('8f5541','M162 167L167 165L170 171M167 161L171 168')
p('lapis','M94 65Q61 125 16 113L28 129L16 141Q72 143 111 80Z')
l('gold','M100 69Q66 129 28 121',2)
layer('peiUpper')
p('black','M99 124L143 126L156 211L157 288L183 302L141 304L136 246L115 185L100 302L75 313L75 291Q89 282 83 201Z')
l('line','M83 236L99 249M143 261L155 267M144 284L158 279M83 265L95 272M143 299L173 300M79 306L97 296',2)
p('lapis','M91 122Q81 198 35 248L69 237L54 281L93 258L124 164L158 254L185 272L166 236L201 246Q170 189 146 120Z')
p('blue','M106 138Q94 212 61 242L97 217L112 179L111 219L127 181L135 206L146 192L173 239L143 135Z')
l('gold','M92 145L82 200L65 224L77 219L64 247M151 150L160 216L171 241',2)
gem(119,185,10)
layer('peiLower')
p('metal','M100 65L82 71L73 122L84 160L101 156L94 116L110 87Z')
p('lapis','M109 70Q70 41 59 104L76 90L112 99Z')
l('gold','M66 93L85 80L108 93M73 109L95 121M78 120L98 138M85 149L101 152',2)
gem(90,78,8)
p('mist','M95 168L119 167L235 274L108 187Z')
p('blue','M116 175L223 264L119 184Z',None)
l('bright','M111 171L232 272',2)
p('gold','M71 139L109 170L136 154L124 176L112 190L86 197L103 179L66 143Z')
p('skin','M79 159L98 150L109 169L97 179L82 172Z')
l('8f5541','M84 166L99 154M88 171L103 159M94 173L103 166')
gem(113,177,7)
layer('peiArm')
pei='peiLower peiUpper peiArm'
save('actor_pei',pei,'0 0 248 320',(310,400))
save('char_pei',pei,'69 -2 120 120',(384,384))

# Lu Xuansong and Yanchen face left in their native stance.
for sage,shift,robe,border in [('lu',109,'blue','ocean'), ('yan',77,'plum','clay')]:
    group(f'translate({shift+164} 0) scale(-1 1)')
    if sage=='yan':
        e('plum',164,66,66,edge='line',w=2)
        for r in (56,60,51): e(None,164,66,r,edge='line',w=1)
        for n in range(12):
            group(f'rotate({n*30} 164 66)')
            p('gold','M159 12L164 2L169 12L164 20Z')
            end()
    bodice(robe,border)
    head(sage)
    end()
    layer(sage+'Top')
    group(f'translate({shift} 0)')
    p('black','M-45 242H46L58 309L34 314L-9 291L-40 309L-69 305L-48 294Z')
    p(robe,'M-28 117L23 122Q29 174 78 282L59 275L63 293L-70 298L-53 213Z')
    p(border,'M-21 134Q-34 230 -56 286L-41 275L-18 172L-16 267L6 290L27 258L10 170L48 269L66 279L30 191L23 131Z')
    l('line','M-9 142L-8 254L5 272L19 251L5 138M-61 286Q0 292 56 281M19 146L44 229',2)
    for y in [183,221,254]: gem(2,y,8)
    end()
    layer(sage+'Lower')
    group(f'translate({shift} 0)')
    p(robe,'M30 85L51 111Q65 165 84 195L95 225Q28 207 13 150L8 123Z M-36 75L-50 98L-72 233Q-16 180 -12 122Z')
    p(border,'M10 121L25 102L68 205L9 152Z M-43 92L-20 123L-32 165L-61 196Z')
    l('gold','M36 103Q31 161 77 209L14 139M-47 120L-52 174L-25 145M33 126L13 137',2)
    p('skin','M-7 127L-32 124L-33 135L-18 145L-5 142L7 150L20 142L19 128Z')
    l('8f5541','M-19 140L-11 130M-15 143L-7 136L7 146M-7 127L8 139M6 130L19 139')
    cloud(45,177,.46,54,'gold')
    cloud(-43,163,.53,-49,'gold')
    if sage=='yan':
        p('jade','M-13 122L-14 99L8 93L18 124L7 136Z')
        l('gold','M-11 109L7 100L12 123L-11 120',2)
        gem(0,115,7)
    else:
        l('gold','M-30 136L47 121',4)
        p('paper','M-42 130Q-76 144 -73 210L-88 227Q-45 216 -46 173L-26 140Z')
        l('line','M-29 124L-33 141M-19 125L-22 135',3)
    end()
    layer(sage+'Arm')
    figure=f'{sage}Lower {sage}Top {sage}Arm'
    save('actor_'+sage,figure,'0 0 216 320' if sage=='lu' else '-7 0 190 320',(270,400) if sage=='lu' else (228,384))
    save('char_'+sage,figure,f'{shift-63} -2 120 120',(384,384))


# Mist wolf. Separate the icy facial ruff, legs and foxfire tail.
p('black','M215 114Q274 95 218 35Q263 39 276 75L274 54Q317 110 265 158L283 149Q250 191 215 145Z')
p('metal','M218 127Q287 98 236 51Q271 67 273 99L283 81Q281 122 257 125L269 129L234 141Z',None)
p('jade','M240 132Q290 111 263 71L284 90Q271 54 233 45Q274 49 282 66L277 42Q314 132 240 132Z','bright',1.2)
l('bright','M257 157Q299 140 298 99M228 32L240 36')
layer('brush')
p('black','M177 133L206 138L187 193L171 223L148 223L151 209L170 203Z')
l('jade','M159 219L167 210L182 205')
layer('farLeg')
p('metal','M161 101Q205 60 230 114L231 153L248 179L263 226L277 233L274 242H238L232 232L246 220L223 183Q191 180 186 148L169 148Z')
p('black','M177 119L211 130L220 167L240 188L254 225L272 238L240 238L249 218L226 179L199 173Z',None)
l('line','M231 194L245 199L235 203M247 224L261 222',2)
l('bright','M247 238L252 232M239 238L243 232',1.5)
layer('haunch')
p('black','M76 155L110 154Q106 214 61 230L53 267L16 268Q16 254 38 250L47 222Z')
p('metal','M101 167Q92 206 55 225L42 256L29 257L39 248L47 214Z',None)
l('line','M41 239L60 230M44 231L60 238',2)
for x in range(19,51,10): p('mist',f'M{x} 261l-7 12 13 -5Z')
layer('fore')
p('black','M60 126L67 59L82 66Q130 26 163 32L135 53L188 39L163 73L207 68L185 88Q233 120 192 153L138 177L114 166L115 202L63 171Z')
p('metal','M66 102Q78 54 153 35L133 51L159 49L144 68L186 53L155 93L184 88L168 111L191 113L151 155L141 136L115 170Z',None)
p('mist','M81 90L130 48L104 74L138 61L108 95L130 88L105 128Z',None)
l('line','M156 88L175 128L144 158M178 84L199 125L171 146',2)
gem(180,110,13,'red')
layer('wolf')
p('metal','M139 118Q176 85 184 139L154 201L142 241L153 253L151 265L113 265L117 249L128 242L127 206L135 171L124 151Z')
p('black','M159 121L181 132L147 209L144 242L151 258L118 256L137 239L141 193L135 189Z',None)
p('gold','M123 210L160 189L146 229L129 236Z')
gem(141,219,10)
for x in range(109,150,11): p('mist',f'M{x+7} 254l-10 17 15 -7Z')
l('bright','M132 157Q138 152 148 143L141 163L167 140M139 187L157 159',1.6)
layer('near')
p('black','M45 104L23 50Q53 54 71 83L121 48L111 95L145 89L118 120L147 122L124 145L146 169L111 165L96 189L69 159L54 181L32 188L19 173L33 147L23 133Z')
p('metal','M36 145L33 106L52 119L47 94L62 106L99 77L87 106L126 89L103 121L132 114L109 128L125 152L102 147L102 174L77 147L54 169L36 176Z',None)
p('mist','M35 125L32 85L43 109L63 119L91 85L83 117L105 111L86 127L99 151L78 144L59 166L26 179L30 165L46 147Z',None)
p('black','M37 128L47 135L79 116L64 145L54 149L49 169L62 174L35 187L19 178L29 168L37 171L43 146Z')
p('jade','M48 139L72 126L60 142Z M32 120L40 137L34 132Z','bright',1.8)
p('white','M57 173L60 182L67 169Z')
p('gold','M48 129L60 100L61 117Z M85 100L116 43L104 87L92 92Z')
gem(56,113,6,'red')
l('bright','M30 162L45 144M72 127L89 118M119 151L90 129',2)
layer('snout')
save('enemy_wolf','brush farLeg haunch fore wolf snout near','0 0 300 300')


# Bronze-and-malachite guardian, segmented fists and stone shoes.
def dial(x,y,r,inside='ocean',detail='line',spokes=8):
    e(inside,x,y,r,edge='ink',w=2.6)
    group(f'translate({x} {y})')
    for k in (0.96,0.63,0.55): e(None,0,0,r*k,edge=detail,w=1.3)
    for i in range(spokes):
        group(f'rotate({360*i/spokes}) scale({r/28})')
        l(detail,'M-4 -20L0 -24L4 -20M0 -24L0 -20',1.5)
        end()
    gem(0,0,r*.39)
    end()

def shoe():
    p('black','M3 0L56 10L62 68L83 81L87 106H-11L-18 86L-6 52Z')
    p('metal','M2 21L51 21L66 49L41 72L6 61Z')
    p('bone','M4 44L44 53L61 43L63 54L41 69L3 59Z')
    p('metal','M-9 79L43 72L72 80L82 101L-14 100Z')
    l('gold','M-10 77L42 70L71 78M12 88L16 101M37 86L47 104M67 88L72 100',2.5)
    dial(24,28,23)

group('translate(170 167) scale(.95 1)')
shoe()
end()
p('black','M96 69L174 34L230 87L251 129L210 140L195 184L215 208L152 213L87 187Z')
p('metal','M97 78L161 58L207 83L252 63L226 129L185 159L103 144Z')
p('gold','M103 86L179 115L236 91L228 107L184 131L120 114Z')
dial(176,125,30)
p('metal','M127 66L138 22L159 19L175 7L203 29L215 62L200 98L169 91L146 69Z')
p('black','M147 35L179 55L209 39L196 74L182 83L158 67Z')
p('gold','M180 41L193 17L225 7L205 33L188 46L180 63L165 40L145 36L131 12L156 24Z')
p('jade','M152 44L178 55L165 58Z M188 56L204 44L198 57Z','bright',1.5)
l('line','M171 68L181 71L192 67M140 153L205 166L191 183L157 172',2)
layer('golem')
group('translate(36 179)')
p('black','M10 24L44 -20L108 -35L76 14L57 55Z')
shoe()
end()
layer('rockFoot')
def fist():
    p('black','M47 3L78 -17L121 26L103 74L90 117L4 95L18 42Z')
    p('metal','M13 36L19 7L84 -26L119 6L107 52L72 67Z')
    p('gold','M13 29L77 46L111 22L109 39L79 59L12 41Z')
    dial(72,9,34)
    p('metal','M7 69L21 54L83 69L98 127L85 155L38 168L8 146Z')
    l('gold','M13 85L29 68L77 80L84 113L78 126L22 113Z',3)
    for x in range(4,85,23):
        p('bone',f'M{x} 133l17 -9 13 16 -3 21 -17 3 -11 -14Z')
    gem(46,95,22)
group('translate(181 87) scale(.86 .88)')
fist()
end()
layer('right')
group('translate(17 65)')
fist()
end()
layer('fist')
save('enemy_warden','right golem rockFoot fist','0 0 300 300')

# Bronze crane swordsman with swept banners.
def mask():
    p('black','M-17 -10L13 -18L22 9L12 32L-17 24L-26 2Z')
    p('gold','M-20 -8L-34 -28L-10 -14L0 -31L8 -14L28 -30L17 -8L7 -2L5 18L-4 25L-8 -4Z')
    p('red','M-24 -6L-8 2L-20 6Z M6 2L22 -8L18 5Z','ffbe59',1.7)
    l('line','M-19 10L-12 19M13 18L16 8',1.4)

def plumage(x,y,s=1):
    group(f'translate({x} {y}) scale({s})')
    p('metal','M-14 0L0 -22L14 0L26 -9L16 17L-2 32L-22 10L-24 -6Z')
    for sign in (-1,1):
        group(f'scale({sign} 1)')
        p('gold','M0 -3L21 -23L37 -30L26 -14L45 -21L29 -2L41 -6L12 21L13 9L5 15Z')
        p('ink','M4 4L27 -9L18 7L6 12Z')
        p('jade','M6 5L21 -3L14 6Z','bright')
        end()
    p('bone','M-9 11L0 1L11 11L2 35L-2 20Z')
    l('ink','M1 6L1 20',1)
    end()

def crown():
    p('paper','M133 47L142 18L162 36L177 18L198 37L216 27L207 68L224 87L192 76L178 104L144 83L115 97Z')
    p('black','M140 46L165 22L187 39L200 63L172 91L153 74Z')
    p('gold','M138 42L151 12L161 28L167 5L182 32L198 21L195 44L179 41L169 53Z')
    l('line','M153 67L167 81L182 67M165 49L170 62M128 66L124 85M200 45L214 81',2.5)
    gem(166,53,11,'ember')
    for x,y in [(151,33),(178,33),(192,37)]: e('cream',x,y,2)
p('black','M127 101L188 113L209 243L243 282L192 287L160 218L119 282L78 291L118 200Z')
p('metal','M129 104L89 212L126 202L89 232L119 237L156 197L183 254L225 238L195 215L280 239L215 181L187 109Z')
p('metal','M186 64L206 71L210 101L223 131L212 151L199 127L196 102L178 101Z')
l('line','M205 129L212 137L222 128M196 97L208 91M197 105L208 99',2)
p('clay','M132 113L156 138L114 205L146 188L191 117L207 176L276 192L209 165L183 113Z')
l('line','M130 146L91 212L127 200M188 165L248 216L207 205L211 231M129 244L105 253M198 243L210 260',2)
p('black','M137 45L155 32L202 62L189 109L142 118L110 65Z')
p('metal','M121 56L158 73L199 49L198 88L178 110L139 99Z')
p('gold','M122 64L175 82L190 64L180 96L139 85Z')
dial(160,114,18,'plum')
p('red','M155 18Q187 5 223 35L286 18L261 45L292 54Q201 54 198 29Z')
group('translate(163 32) scale(.87 .87)')
mask()
end()
layer('iron')
p('metal','M118 60L148 74L125 106L123 140L94 141L111 90Z')
dial(128,65,23,'plum')
l('line','M105 114L124 121M102 122L123 126',2)
layer('gauntlet')
p('paper','M7 288L88 153L113 160L46 253Z')
p('gold','M13 277L101 149L96 166Z',None)
p('gold','M73 144L97 148L127 116L133 119L111 155L125 173L104 170Z')
p('black','M96 139L109 129L126 141L116 157L100 154Z')
gem(110,145,6,'red')
layer('ironBlade')
save('enemy_puppet','iron gauntlet ironBlade','0 0 300 300')


# Frost serpent.
p('lapis','M73 212C-9 153 153 120 228 168Q304 214 233 222Q301 220 271 118C337 214 266 307 112 291Q-45 268 34 204Z')
p('blue','M12 226Q55 183 148 227Q164 239 207 222Q148 262 69 239L21 260Z')
p('jade','M150 150Q288 161 261 216Q251 177 150 150M284 138Q318 222 227 264Q304 222 284 138Z','bright',1)
l('blue','M61 212Q143 291 243 249M45 189Q90 143 169 161',6)
for x in range(40,240,19):
    y=251+18*math.sin((x-40)/62)
    l('mist',f'M{x} {y-12}l6 13 -11 15',1.5)
layer('coil')
p('lapis','M135 90Q191 88 151 54L107 50L142 21Q205 16 219 77Q239 139 151 166Q117 203 162 231L73 216Q52 142 127 115Z')
p('blue','M155 53Q203 76 141 119Q67 156 107 216L144 225Q89 177 155 148Q229 90 179 54Z')
for i in range(10):
    y=71+i*15
    x=137+42*math.cos((y-70)/41)
    l('bright',f'M{x-12} {y}l13 6 16 -7',1.6)
for i in range(5):
    gem(197-i*7,66+i*19,8,'blue')
layer('cobra')
p('black','M46 72L101 26L140 14L177 53L101 62L75 111L54 99L79 72Z')
p('metal','M38 70L75 44L101 18L142 23L172 2L158 38L181 51L133 47L164 78L102 60L65 58Z')
p('jade','M48 64L92 39L119 35L101 47L150 37L117 58L78 52Z','bright')
p('black','M76 48L122 26L102 47Z')
e('bright',96,40,5)
e('ink',97,40,1.4,4)
p('mist','M57 69L71 66L69 94Z M80 66L87 65L80 84Z M66 97L70 87L73 96Z')
p('gold','M120 28L171 5L139 31L144 20Z')
l('bright','M34 72Q59 63 105 26M53 101L72 109L107 62',1.5)
l('purple','M83 72C62 106 35 82 12 121M35 102L19 104',2)
layer('fang')
save('enemy_serpent','coil cobra fang','0 0 300 300')

# Celestial gate high priest and suspended broken annulus.
for side in ('leftFan','rightFan'):
    group('translate(155 144)'+(' scale(-1 1)' if side=='rightFan' else ''))
    for i in range(5):
        group(f'rotate({(i-2)*28})')
        p('bone','M-132 -24L-115 -34L-96 -14L-90 12L-120 26L-136 13Z')
        l('line','M-131 -21L-128 14L-117 21L-105 0L-114 -25',3)
        gem(-117,-3,10,'clay')
        end()
    end()
    layer(side)

p('paper','M148 51Q170 29 203 80Q184 121 229 198L211 189L255 262L211 247L209 292L172 262L158 300L118 266L73 282L97 226L27 261Q124 173 121 139Z')
p('gold','M158 99Q161 148 107 223L147 204L128 247L171 228L195 274L185 207L235 239Q189 151 177 96Z')
p('black','M162 82L179 93L194 219L168 179L145 202Z')
dial(171,115,20,'clay')
gem(169,155,12,'red')
p('paper','M152 46L166 18L188 28L206 77L184 67L164 102L136 76Z')
crown()
l('line','M147 70L121 175L83 218M202 117L220 192M169 185L164 250L140 263',2.6)
layer('portal')
p('bone','M150 72Q91 92 101 126Q84 157 39 130L61 161L20 147Q50 204 104 192L127 203L168 99Z')
p('paper','M145 84Q110 80 99 124Q64 195 19 130Q59 178 77 138Q87 96 143 70Z')
l('line','M27 152Q96 219 131 145L154 104M79 179L95 168L108 178L128 126',2.6)
gem(107,142,15,'clay')
layer('cloud')
save('enemy_trial_gate','leftFan rightFan portal cloud','0 0 304 304')


# Sky blade, trident, meridian wheel and the inventory assembly.
p('mist','M84 33L280 35L330 44L280 53L84 55Z')
p('jade','M96 42L325 44L99 54Z',None)
l('white','M85 37L264 39L321 44M141 48L256 45',1.35)
p('ocean','M3 39H98V50H3Z')
for x in (5,12,17,52,68,73,78):
    l('gold',f'M{x} 39L{x+4} 49',2.7)
p('gold','M76 44L89 29L104 26L115 9L112 31L159 44L112 56L115 79L100 61L89 58Z')
gem(105,44,14)
for x in (175,195,210): gem(x,44,4)
layer('blade')
p('black','M158 131L147 105L125 96L130 58L140 84L153 77L168 4L180 77L194 84L209 54L211 96L185 105L179 131Z')
p('gold','M159 120L153 83L166 22L175 77L188 95L202 83L197 93L175 108L175 119Z')
p('mist','M157 85L168 4L168 91Z')
l('line','M136 85L154 95M156 124L180 122',2)
gem(167,90,12,'red')
layer('lance')
p('blue','M92 206Q83 296 174 301Q235 301 240 208Q198 283 142 241L164 235L120 202L124 231Z')
p('jade','M112 244Q163 295 219 235Q187 328 112 244Z')
p('gold','M87 201L119 240L117 211L146 231L133 236Q170 267 209 239L185 267Q129 276 87 201Z')
l('bright','M99 231Q118 303 192 289L213 270M135 251Q185 279 231 222',2)
gem(156,261,9,'purple')
layer('moon')
group('translate(195 194)')
for i in (0,180):
    group(f'rotate({i}) translate(-166 -224)')
    brush.append(parts['moon'])
    end()
end()
group('translate(14 281) rotate(-45) scale(1.21 1.13) translate(0 -44)')
brush.append(parts['blade'])
end()
group('translate(28 15) rotate(-42) translate(-168 0)')
p('ocean','M160 106H176V384H160Z')
l('gold','M163 105L163 382M158 128H180M158 370H180',4)
brush.append(parts['lance'])
end()
layer('armory')
save('weapon_arsenal_trio','armory','0 0 319 319')
# Shadow/talisman adversaries, sky guardian and thunderstorm.
p('plum','M105 157Q111 114 86 64L135 86L148 26L168 81L204 58L174 132L212 113L174 181L235 216L193 210Q187 261 111 299Q144 251 129 231Q83 271 16 201L82 222L68 166Z')
p('black','M119 91L151 100L172 77L169 142Q132 177 171 217Q95 190 48 207L82 181L68 177L104 152Z')
p('purple','M123 99L147 39L155 75L204 36L193 96L162 128L178 90L136 109Z')
p('ink','M133 95L154 64L162 82L185 66L165 110L148 128L151 103Z')
p('ember','M141 91L155 100L146 101Z M158 99L178 81L169 97Z','ffb391')
for x,y,r in [(96,186,5),(72,198,3),(91,224,2),(182,177,3),(150,273,4)]:
    e('purple',x,y,r)
gem(144,149,27,'purple')
layer('shade')
for i in (1,-1):
    group(f'translate(142 127) scale({i} 1)')
    p('black','M11 8Q81 7 122 -54L113 -28L145 -49L116 -6L132 -15L119 14L104 3L89 26L78 21L103 -1Q52 72 -7 38Z')
    l('purple','M-3 19L62 23L103 -3L133 -37M86 -1L95 -7L92 10',4)
    end()
layer('shadeHands')
save('enemy_shadow','shadeHands shade','0 0 300 300')
group('translate(-6 53) scale(0.97 0.92)')
brush.extend([parts['ribbon'],parts['face']])
end()
layer('haunt')
save('enemy_trial_heart','shadeHands shade haunt','0 0 300 300',colors={'plum':'metal','purple':'mist','gold':'jade'})
dial(150,134,106,'lapis','bright',18)
for i in range(7):
    group(f'translate(150 134) rotate({i*360/7})')
    p('purple','M-23 -74L-85 -100L-6 -138L-28 -117L19 -77Z')
    l('bright','M-1 -30L-30 -79L-13 -76L-43 -109L-12 -122',3)
    end()
p('paper','M166 60L99 143H139L94 279L206 112L158 117Z','ffffff',3)
p('gold','M146 129L130 145L165 121L121 224L200 120Z',None)
layer('thunder')
save('enemy_trial_thunder','thunder','0 -8 300 300')
p('gold','M231 6L252 28L242 61L224 260L215 282L212 255L230 66L209 22Z')
dial(231,46,29,'mist')
p('paper','M200 97L236 124L220 192L171 139Z')
l('gold','M213 111L222 143L199 152',3)
layer('staff')
p('blue','M148 60Q170 24 193 73Q196 128 226 186L205 172L215 250L181 218L165 283L145 212L121 241L131 186L69 201Q135 158 148 60Z')
p('paper','M141 74L169 112L199 61L184 158L169 245L152 167Z')
l('gold','M135 140L151 178L162 205L172 130M181 203L189 193L195 158',2)
gem(167,134,22)
plumage(169,61)
layer('sentinel')
save('enemy_sentinel','staff sentinel cloud','0 0 306 306')
for sign in (-1,1):
    group(f'translate(150 148) scale({sign} 1)')
    for i in range(7):
        group(f'rotate({-12+i*11}) scale({1-i*.065})')
        p('blue','M-2 22L31 -28L97 -49L159 -110Q143 -32 72 14L132 5L38 34Z')
        p('lapis','M0 11L59 -27L133 -75L67 -7Z',None)
        l('purple','M20 17L56 -11L92 -23L112 -47L134 -71',4)
        l('white','M20 17L56 -11L92 -23L112 -47L134 -71',1.4)
        end()
    end()
    layer('wingL' if sign<0 else 'wingR')
plumage(150,46,1.25)
p('gold','M149 82L82 66L109 153L66 227L118 215L128 251L147 288L172 211L225 222L188 145L208 69Z')
p('lapis','M87 77L146 116L206 80L169 159L193 209L149 181L117 221L126 157Z')
l('line','M78 83L147 130L214 90M121 235L147 190L179 217',3)
dial(150,134,31,'clay')
gem(149,217,18,'blue')
for sign in [-1,1]:
    group(f'translate(148 218) scale({sign} 1)')
    p('bone','M6 -22L43 -42L39 7L64 16L54 30L51 19L33 14L41 31L34 42L28 25L14 30L7 46L6 22L25 4Z')
    l('line','M31 2L40 -14M24 5L29 -28',2)
    end()
layer('roc')
save('enemy_roc_sky_general','wingL wingR roc','-9 -9 318 318')


# War god. In a 385px playfield plate the three lock points fall at
# (76,296), (216,142), (366,281), allowing the pose to anticipate slightly.
for sign in (-1,1):
    group(f'translate(218 203) scale({sign} 1)')
    p('red','M-2 -120Q-22 -181 -56 -181Q-21 -129 -102 -122Q-165 -127 -116 -184Q-182 -145 -144 -89Q-190 -114 -210 -80Q-146 -64 -158 33Q-103 143 -144 165L-93 131L-101 190L-53 164L-29 223L-1 182Z')
    l('ember','M-1 -102C-62 -61 -158 -140 -180 -98M-156 -63Q-88 -49 -121 84L-64 57L-82 159L-43 117L-12 186',9)
    p('black','M5 16L-49 -37L-109 -30L-80 68L-46 78L-67 100L-20 149L10 184Z')
    p('gold','M7 44L-80 -29L-135 -43L-91 15L-103 39L-24 71L-12 157L-41 98L-58 104L-35 149L-6 179Z')
    p('clay','M2 68L-29 50L-69 59L-35 72L-9 92L-19 111L0 148Z')
    dial(-94,4,35,'clay')
    end()
gem(217,267,32,'red')
layer('titan')
p('black','M151 77L167 41L201 87L222 18L243 71L289 26L269 104L313 90L259 168L281 192L251 185L225 221L183 183L159 199L162 153L113 114L165 120Z')
p('gold','M181 111L141 72L169 23L157 61L196 81L221 48L250 82L289 38L280 86L249 117L281 111L253 157L221 206L168 149L154 115Z')
p('black','M152 120L200 148L217 135L235 149L267 124L251 163L232 166L217 198L205 166L180 163Z')
p('ember','M173 139L204 152L189 155Z M237 151L258 135L244 155Z','cream',2)
p('clay','M215 57L236 111L218 148L188 110Z')
p('gold','M187 169L215 179L245 170L222 194L211 193Z')
p('ink','M197 174L202 184L207 176L215 187L226 174L230 181L235 174Z')
gem(217,128,16,'ember')
l('cream','M216 117L216 139M127 120Q77 95 67 50M265 168Q323 160 307 210',2)
layer('titanMask')
p('black','M123 206Q45 166 23 251L54 271L12 313L21 366L51 320L81 397L100 368L121 328L139 366L148 333L136 277L95 258Z')
p('clay','M62 203L15 217L66 230L90 261L130 253L113 219Z')
for x,y,a in [(13,285,13),(41,302,5),(82,316,-12),(116,300,-28)]:
    group(f'translate({x} {y}) rotate({a})')
    p('gold','M1 8L14 -8L22 15L13 51L-6 72L6 37Z')
    l('cream','M11 6L13 28L4 55',1.8)
    end()
dial(76,288,40,'plum')
layer('claw')
p('black','M298 212L317 259L364 250L381 291L345 310L301 300L268 267Z')
p('plum','M344 411L365 230L336 118L364 145L400 8L407 137L430 122L382 240L364 418Z')
p('gold','M351 387L371 195L352 141L371 154L399 33L398 167L417 149L380 215L358 407Z')
l('white','M398 49L371 167L404 157L381 195',3)
gem(385,176,21,'purple')
dial(354,281,35,'plum')
layer('halberd')
save('boss_zhulong_titan','titan titanMask claw halberd','0 0 440 440',(624,624))
group('translate(24 87) scale(1.2)')
head('player')
end()
p('black','M176 149L105 64L163 84L134 34L213 91L218 16L243 112L286 150L254 141L270 188L208 158L199 203Z')
p('plum','M115 68L167 86L190 127L225 101L261 128L215 146L205 165L160 129Z')
p('red','M154 101L205 128L178 124Z M225 123L249 111L242 123Z','ffac7a',2.4)
p('bone','M217 164L225 191L233 163L252 177L259 162L257 191L219 208Z')
gem(211,116,12,'ember')
layer('asura')
save('avatar_asura_demon','titan asura claw','0 0 440 440',(450,450),{'clay':'plum','ember':'red','gold':'purple'})
group('translate(59 -9) scale(.76)')
brush.extend([parts['coat'],parts['tail'],parts['skirt'],parts['call'],parts['breast'],parts['ribbon'],parts['face'],parts['sleeve']])
end()
for i in range(-3,4):
    group(f'translate(155 131) rotate({i*21}) translate(-5 125) scale(.38 .58) rotate(-90) translate(-66 -44)')
    brush.append(parts['blade'])
    end()
layer('taiqing')
save('avatar_taiqing_immortal','leftFan rightFan taiqing','0 -9 310 310',colors={'ocean':'gold','jade':'ocean','red':'jade'})
p('red','M136 47L125 32L129 20L180 19L193 39L156 60Z')
e('skin',156,74,53,49,'ink',2)
e('black',136,44,26,22)
e('black',171,40,25,22)
e('black',112,34,20,24)
e('black',201,34,20,24)
l('gold','M110 15L129 37L142 55M209 16L181 38L174 48',4)
gem(155,55,8,'red')
for x in (134,173):
    e('ink',x,78,6,9)
    e('white',x+2,75,2.5)
    e('f49d87',x+1,94,9,3)
l('9d4445','M144 97Q153 108 162 98',3)
p('clay','M113 110Q57 131 60 209L127 177L182 185L241 199Q257 122 190 104Z')
p('gold','M103 119L131 138L153 115L171 134L201 119L202 209L233 254H72L102 195Z')
dial(148,198,44,'clay')
for x in [94,206]:
    e('skin',x,158,16,13,'ink',2)
    l('line',f'M{x-10} 177L{x+9} 180',2)
e('black',112,261,26,10)
e('black',183,261,26,10)
layer('acolyte')
save('actor_golden_pill_acolyte','acolyte','0 0 300 300')


# Pack variable-sized regions with a 4px gutter. Coordinates in local space.
def bake():
    slots = {}
    for name, svg in parts.items():
        if name in ('kneel','armory','acolyte','asura','taiqing'):
            continue
        size = 444 if name in ('titan','titanMask','claw','halberd') else 340
        im = raster(svg, f'-8 -8 {size+16} {size+16}', (size+16,size+16))
        box = im.getbbox()
        slots[name] = (box[0]-8, box[1]-8, im.crop(box))
    width = 2048
    x = y = 4
    row = 0
    packed = []
    for name,(left,top,im) in sorted(slots.items(),key=lambda item: -item[1][2].height):
        if x + im.width + 4 > width:
            y += row + 4
            x, row = 4, 0
        packed.append((name, [x,y,im.width,im.height,left,top], im))
        row = max(row,im.height)
        x += im.width + 4
    sheet = Image.new('RGBA',(width, y+row+4))
    for name,rect,im in packed:
        sheet.paste(im,rect[:2])
    sheet.save(OUT/'v3_actor_parts.webp', quality=93, alpha_quality=100, method=5)
    regions = {n:r for n,r,_ in packed}
    markup = '\n'.join(f'      {k}: {json.dumps(regions[k])},' for k in slots)
    text = JS.read_text(encoding='utf8')
    text, changes = re.subn(r'(?<=// BEGIN BAKED REGIONS\n).*?(?=    // END BAKED REGIONS)', markup + '\n', text, flags=re.S)
    assert changes == 1, 'Missing marker block'
    target = JS if len(sys.argv)==1 else OUT/'actor-motion.js'
    target.write_text(text,encoding='utf8',newline='\n')
    print(len(paintings), 'renders;', sheet.size, len(packed), 'articulated pieces')

bake()
