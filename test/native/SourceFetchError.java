import tv.langa.app.LibraryServer;
import android.content.Context;
import com.sun.net.httpserver.HttpServer;
import java.io.*;
import java.net.*;
import org.json.JSONObject;
// /api/source-fetch do APK: devolve ao cliente o status real da lista (ex.: 403) e o tipo de erro, sem o endereço.
public class SourceFetchError{
 static String cookie;
 static int status;
 static String call(String base,String path)throws Exception{HttpURLConnection c=(HttpURLConnection)new URL(base+path).openConnection();if(cookie!=null)c.setRequestProperty("Cookie",cookie);status=c.getResponseCode();String value=c.getHeaderField("Set-Cookie");if(value!=null)cookie=value.split(";")[0];InputStream in=status<400?c.getInputStream():c.getErrorStream();if(in==null)return "";try(InputStream body=in){return new String(body.readAllBytes(),"UTF-8");}finally{c.disconnect();}}
 public static void main(String[] args){try{run();}catch(Throwable e){e.printStackTrace();System.exit(1);}System.exit(0);}
 static void run()throws Exception{
  HttpServer list=HttpServer.create(new InetSocketAddress("127.0.0.1",0),0);
  list.createContext("/proibido.txt",x->{x.sendResponseHeaders(403,-1);x.close();});
  list.createContext("/ok.txt",x->{byte[] b="Episódio ok".getBytes("UTF-8");x.sendResponseHeaders(200,b.length);x.getResponseBody().write(b);x.close();});
  list.start();
  String host="http://127.0.0.1:"+list.getAddress().getPort();
  LibraryServer server=new LibraryServer(new Context());String base=server.origin();
  try{
   call(base,"/");
   String ok=call(base,"/api/source-fetch?url="+URLEncoder.encode(host+"/ok.txt","UTF-8"));
   if(status!=200||!ok.equals("Episódio ok"))throw new Error("Leitura normal falhou: "+status+" "+ok);
   String body=call(base,"/api/source-fetch?url="+URLEncoder.encode(host+"/proibido.txt","UTF-8"));
   JSONObject error=new JSONObject(body);
   if(status!=502)throw new Error("Status local esperado 502, veio "+status);
   if(error.optInt("upstream")!=403)throw new Error("Status real da lista perdido: "+body);
   if(!error.optString("kind").equals("IOException"))throw new Error("Tipo de erro ausente: "+body);
   if(body.contains("127.0.0.1:"+list.getAddress().getPort())||body.contains("proibido"))throw new Error("Endereço vazou no erro");
   System.out.println("source-fetch devolve status real: "+error.optString("error"));
  }finally{server.close();list.stop(0);}
 }
}
