// مشوار: تطبيق الموبايل. الخريطة جوه WebView (MapLibre + خرايط OpenStreetMap الحقيقية).
// الـ GPS والصوت العربي بيشتغلوا من جوه الصفحة نفسها، عشان التطبيق يفتح في Expo Go على أي موبايل.
import React from 'react';
import { StyleSheet, View, Platform } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { WebView } from 'react-native-webview';
import mapHtml from './mapHtml';

export default function App() {
  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <WebView
        originWhitelist={['*']}
        source={{ html: mapHtml, baseUrl: 'https://mishwar.app/' }}
        javaScriptEnabled
        domStorageEnabled
        geolocationEnabled
        mediaPlaybackRequiresUserAction={false}
        allowsInlineMediaPlayback
        setSupportMultipleWindows={false}
        overScrollMode="never"
        bounces={false}
        style={styles.web}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#f4f6f8', paddingTop: Platform.OS === 'android' ? 28 : 44 },
  web: { flex: 1, backgroundColor: '#f4f6f8' },
});
