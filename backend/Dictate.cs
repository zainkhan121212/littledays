using System;
using System.Speech.Recognition;
using System.Globalization;
class Dictate {
  static void Main() {
    Console.OutputEncoding = new System.Text.UTF8Encoding(false);
    using(var engine = new SpeechRecognitionEngine(CultureInfo.GetCultureInfo("en-US"))) {
      engine.LoadGrammar(new DictationGrammar());
      engine.SetInputToWaveFile("speech.wav");
      RecognitionResult phrase;
      while((phrase=engine.Recognize())!=null) Console.WriteLine(phrase.Text);
    }
  }
}
