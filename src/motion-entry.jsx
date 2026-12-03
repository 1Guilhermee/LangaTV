import React, { Component } from 'react';
import { createRoot } from 'react-dom/client';
import SplitText from './component/SplitText.jsx';
class TitleFallback extends Component {
 constructor(props){super(props);this.state={failed:false};}
 static getDerivedStateFromError(){return {failed:true};}
 render(){return this.state.failed?this.props.text:this.props.children;}
}
window.langaMountSplitHeadline=function(host,text){
 const root=createRoot(host);
 root.render(<TitleFallback text={text}><SplitText text={text} tag="span" className="langa-split-title" splitType="words" delay={40} duration={0.5} effect="rise" from={{opacity:0,y:12}} to={{opacity:1,y:0}} ease="power3.out" trigger="load" loop={false} hoverEffect="none" textAlign={host.closest('.source-welcome')?'center':'left'}/></TitleFallback>);
 return ()=>root.unmount();
};
