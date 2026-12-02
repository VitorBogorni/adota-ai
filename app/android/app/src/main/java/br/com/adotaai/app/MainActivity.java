package br.com.adotaai.app;

import android.app.Activity;
import android.app.Application;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.os.Bundle;
import android.os.SystemClock;
import androidx.annotation.NonNull;
import androidx.core.content.ContextCompat;
import com.getcapacitor.BridgeActivity;
import java.lang.ref.WeakReference;

/**
 * Conserta a tela "carregando" que ficava presa por cima do app depois de escolher foto da galeria.
 *
 * <p>A biblioteca da câmera (ioncamera-android 1.0.3, usada pelo @capacitor/camera 8) abre essa tela,
 * processa a foto em paralelo e, no fim, manda um broadcast para ela fechar. Com foto pequena em celular
 * rápido o broadcast sai antes de a tela começar a escutar, e ela não fecha nunca (visto no Moto G9 Play,
 * Android 11). Aqui a MainActivity também escuta o aviso: fecha a tela se ela já está aberta, ou fecha a
 * tela que abrir logo em seguida.
 */
public class MainActivity extends BridgeActivity {

    private static final String TELA_CARREGANDO = "io.ionic.libs.ioncameralib.view.IONCAMRLoadingActivity";
    private static final String AVISO_FECHAR = "LoadingActivity_Dismiss";
    /** O aviso que chegou antes da tela só vale para a tela que abrir nesse intervalo. */
    private static final long PRAZO_AVISO_MS = 3000;

    private WeakReference<Activity> telaCarregando = new WeakReference<>(null);
    private long fecharTelaQueAbrirAte = 0;

    private final BroadcastReceiver aoTerminarFoto = new BroadcastReceiver() {
        @Override
        public void onReceive(Context context, Intent intent) {
            Activity tela = telaCarregando.get();
            if (tela == null) {
                fecharTelaQueAbrirAte = SystemClock.uptimeMillis() + PRAZO_AVISO_MS;
            } else if (!tela.isFinishing()) {
                tela.finish();
            }
        }
    };

    private final Application.ActivityLifecycleCallbacks observador = new Application.ActivityLifecycleCallbacks() {
        @Override
        public void onActivityCreated(@NonNull Activity activity, Bundle estado) {
            if (!TELA_CARREGANDO.equals(activity.getClass().getName())) return;
            if (SystemClock.uptimeMillis() <= fecharTelaQueAbrirAte) {
                fecharTelaQueAbrirAte = 0;
                activity.finish();
            } else {
                telaCarregando = new WeakReference<>(activity);
            }
        }

        @Override
        public void onActivityDestroyed(@NonNull Activity activity) {
            if (telaCarregando.get() == activity) telaCarregando.clear();
        }

        @Override
        public void onActivityStarted(@NonNull Activity activity) {}

        @Override
        public void onActivityResumed(@NonNull Activity activity) {}

        @Override
        public void onActivityPaused(@NonNull Activity activity) {}

        @Override
        public void onActivityStopped(@NonNull Activity activity) {}

        @Override
        public void onActivitySaveInstanceState(@NonNull Activity activity, @NonNull Bundle estado) {}
    };

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getApplication().registerActivityLifecycleCallbacks(observador);
        // O aviso sai do próprio app: não precisa aceitar broadcast de fora.
        ContextCompat.registerReceiver(this, aoTerminarFoto, new IntentFilter(AVISO_FECHAR), ContextCompat.RECEIVER_NOT_EXPORTED);
    }

    @Override
    public void onDestroy() {
        unregisterReceiver(aoTerminarFoto);
        getApplication().unregisterActivityLifecycleCallbacks(observador);
        super.onDestroy();
    }
}
