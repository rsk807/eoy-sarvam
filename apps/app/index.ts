import "expo-router/entry";
import { registerWidgetTaskHandler } from "react-native-android-widget";

import { drawOnRequest } from "@/widget";

// Android can start the app only to draw the widget, and then no screen is loaded.
registerWidgetTaskHandler(drawOnRequest);
