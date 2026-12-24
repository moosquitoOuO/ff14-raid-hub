// Canvas geometry rather than a font glyph: the diagonal arrows are not
// available in every browser/system font. Canvas coordinates are Y-down,
// matching the angles used by the encounter rules (0=east, PI/2=south).
const arrows=['→','↘','↓','↙','←','↖','↑','↗'];
export function drawArrowLabel(context,label,x,y,color,size){
 const direction=arrows.indexOf(label);
 if(direction<0)return false;
 context.save();
 context.translate(x,y);
 context.rotate(direction*Math.PI/4);
 context.fillStyle=color;
 context.beginPath();
 const points=[[-.78,-.15],[.12,-.15],[.12,-.41],[.79,0],[.12,.41],[.12,.15],[-.78,.15]];
 context.moveTo(points[0][0]*size,points[0][1]*size);
 for(const [px,py] of points.slice(1))context.lineTo(px*size,py*size);
 context.closePath();
 context.fill();
 context.restore();
 return true;
}
