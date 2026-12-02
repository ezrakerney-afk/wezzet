import sys
from PIL import Image, ImageDraw, ImageFont
R=__import__('os').path.dirname(__import__('os').path.abspath(__file__))+'/../'; F='/usr/share/fonts/opentype/inter/'
def f(n,s): return ImageFont.truetype(F+n,s)
S=2; W,H=1200*S,630*S
RED=(189,31,41); INK=(17,17,17); MUT=(95,95,100); LINE=(230,230,232); TINT=(252,243,243)
im=Image.new('RGB',(W,H),'white'); d=ImageDraw.Draw(im)
P=72*S
logo=Image.open(R+'assets/logo.png').convert('RGBA'); lw=226*S*0.62; logo=logo.resize((int(lw),int(104*S*0.62)),Image.LANCZOS)
im.paste(logo,(P,56*S),logo)
d.text((W-P,78*S),'wezzet.com',font=f('Inter-SemiBold.otf',30*S),fill=INK,anchor='ra')
h=f('InterDisplay-Bold.otf',72*S)
d.text((P,170*S),'800+ free tools',font=h,fill=INK)
d.text((P,258*S),'for AI, developers and the web',font=h,fill=RED)
cards=[('AI tools','AI chat, transcribe, OCR'),('Developer tools','JSON, regex, APIs, MCP'),('Web tools','PDF, images, video, units')]
gap=24*S; cw=(W-2*P-2*gap)/3; y0=400*S; ch=150*S
for i,(t,s) in enumerate(cards):
  x=P+i*(cw+gap)
  d.rounded_rectangle((x,y0,x+cw,y0+ch),radius=18*S,fill=TINT,outline=LINE,width=2*S)
  d.rectangle((x+28*S,y0+30*S,x+28*S+36*S,y0+30*S+5*S),fill=RED)
  d.text((x+28*S,y0+50*S),t,font=f('Inter-Bold.otf',32*S),fill=INK)
  d.text((x+28*S,y0+98*S),s,font=f('Inter-Regular.otf',20*S),fill=MUT)
d.text((P,H-40*S),'Free  ·  No sign-up  ·  Runs in your browser',font=f('Inter-Medium.otf',22*S),fill=MUT,anchor='ls')
im.resize((1200,630),Image.LANCZOS).save(sys.argv[1],optimize=True)
