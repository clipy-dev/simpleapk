/**
 * simpleapk init - Create a new Android project
 * Like `npx create-expo-app` but for native Android
 */

import { existsSync, mkdirSync, writeFileSync, chmodSync } from 'node:fs';
import { join } from 'node:path';
import { logger } from '../utils/logger.js';
import { writeConfig, DEFAULT_CONFIG } from '../utils/config.js';

export function initCommand(program) {
  program
    .command('init [name]')
    .description('Create a new Android project')
    .option('-p, --package <package>', 'Package name (e.g., com.example.myapp)')
    .option('-l, --language <lang>', 'Language: kotlin or java', 'kotlin')
    .option('--min-sdk <version>', 'Minimum SDK version', '24')
    .option('--target-sdk <version>', 'Target SDK version', '34')
    .option('--no-gradle-wrapper', 'Skip Gradle wrapper generation')
    .action(async (name, options) => {
      try {
        await createProject(name || 'MyApp', options);
      } catch (err) {
        logger.error(err.message);
        process.exit(1);
      }
    });
}

async function createProject(name, options) {
  logger.banner();
  logger.info(`Creating new Android project: ${name}`);

  const projectDir = join(process.cwd(), name);

  if (existsSync(projectDir)) {
    throw new Error(`Directory "${name}" already exists.`);
  }

  const packageName = options.package || `com.example.${name.toLowerCase().replace(/[^a-z0-9]/g, '')}`;
  const language = options.language;
  const minSdk = parseInt(options.minSdk);
  const targetSdk = parseInt(options.targetSdk);
  const packagePath = packageName.replace(/\./g, '/');

  logger.step('Creating project structure...');

  // Create directories
  const dirs = [
    '',
    'app/src/main/java/' + packagePath,
    'app/src/main/res/layout',
    'app/src/main/res/values',
    'app/src/main/res/drawable',
    'app/src/main/res/mipmap-hdpi',
    'app/src/main/res/mipmap-mdpi',
    'app/src/main/res/mipmap-xhdpi',
    'app/src/main/res/mipmap-xxhdpi',
    'app/src/test/java/' + packagePath,
    'gradle/wrapper',
  ];

  if (language === 'kotlin') {
    dirs.push('app/src/main/kotlin/' + packagePath);
  }

  for (const dir of dirs) {
    mkdirSync(join(projectDir, dir), { recursive: true });
  }

  // Root build.gradle.kts
  logger.step('Generating build files...');
  writeFileSync(
    join(projectDir, 'build.gradle.kts'),
    `// Top-level build file for ${name}
plugins {
    id("com.android.application") version "8.2.0" apply false
    ${language === 'kotlin' ? 'id("org.jetbrains.kotlin.android") version "1.9.22" apply false' : ''}
}
`
  );

  // settings.gradle.kts
  writeFileSync(
    join(projectDir, 'settings.gradle.kts'),
    `pluginManagement {
    repositories {
        google()
        mavenCentral()
        gradlePluginPortal()
    }
}

dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
    }
}

rootProject.name = "${name}"
include(":app")
`
  );

  // App build.gradle.kts
  writeFileSync(
    join(projectDir, 'app', 'build.gradle.kts'),
    `plugins {
    id("com.android.application")
    ${language === 'kotlin' ? 'id("org.jetbrains.kotlin.android")' : ''}
}

android {
    namespace = "${packageName}"
    compileSdk = ${targetSdk}

    defaultConfig {
        applicationId = "${packageName}"
        minSdk = ${minSdk}
        targetSdk = ${targetSdk}
        versionCode = 1
        versionName = "1.0.0"
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
${language === 'kotlin' ? `
    kotlinOptions {
        jvmTarget = "17"
    }` : ''}
}

dependencies {
    implementation("androidx.core:core-ktx:1.12.0")
    implementation("androidx.appcompat:appcompat:1.6.1")
    implementation("com.google.android.material:material:1.11.0")
    implementation("androidx.constraintlayout:constraintlayout:2.1.4")
}
`
  );

  // Proguard rules
  writeFileSync(
    join(projectDir, 'app', 'proguard-rules.pro'),
    `# Add project specific ProGuard rules here.
# For more details, see
#   http://developer.android.com/guide/developing/tools/proguard.html
-keepattributes *Annotation*
`
  );

  // AndroidManifest.xml
  logger.step('Creating app source files...');
  writeFileSync(
    join(projectDir, 'app', 'src', 'main', 'AndroidManifest.xml'),
    `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">

    <application
        android:allowBackup="true"
        android:icon="@mipmap/ic_launcher"
        android:label="${name}"
        android:supportsRtl="true"
        android:theme="@style/Theme.Material3.Light.NoActionBar">

        <activity
            android:name=".MainActivity"
            android:exported="true">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>

    </application>

</manifest>
`
  );

  // Main Activity
  if (language === 'kotlin') {
    writeFileSync(
      join(projectDir, 'app', 'src', 'main', 'kotlin', packagePath, 'MainActivity.kt'),
      `package ${packageName}

import android.app.Activity
import android.os.Bundle
import android.widget.TextView
import android.view.Gravity

class MainActivity : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        val textView = TextView(this).apply {
            text = "Hello from ${name}!"
            textSize = 24f
            gravity = Gravity.CENTER
        }

        setContentView(textView)
    }
}
`
    );
  } else {
    writeFileSync(
      join(projectDir, 'app', 'src', 'main', 'java', packagePath, 'MainActivity.java'),
      `package ${packageName};

import android.app.Activity;
import android.os.Bundle;
import android.widget.TextView;
import android.view.Gravity;

public class MainActivity extends Activity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        TextView textView = new TextView(this);
        textView.setText("Hello from ${name}!");
        textView.setTextSize(24f);
        textView.setGravity(Gravity.CENTER);

        setContentView(textView);
    }
}
`
    );
  }

  // Resources
  writeFileSync(
    join(projectDir, 'app', 'src', 'main', 'res', 'values', 'strings.xml'),
    `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <string name="app_name">${name}</string>
</resources>
`
  );

  writeFileSync(
    join(projectDir, 'app', 'src', 'main', 'res', 'values', 'colors.xml'),
    `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="primary">#6200EE</color>
    <color name="primary_dark">#3700B3</color>
    <color name="accent">#03DAC5</color>
    <color name="white">#FFFFFF</color>
    <color name="black">#000000</color>
</resources>
`
  );

  writeFileSync(
    join(projectDir, 'app', 'src', 'main', 'res', 'values', 'themes.xml'),
    `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <style name="Theme.${name}" parent="android:Theme.Material.Light.NoActionBar">
        <item name="android:colorPrimary">@color/primary</item>
        <item name="android:colorPrimaryDark">@color/primary_dark</item>
        <item name="android:colorAccent">@color/accent</item>
    </style>
</resources>
`
  );

  // Gradle wrapper
  if (options.gradleWrapper !== false) {
    logger.step('Setting up Gradle wrapper...');
    writeFileSync(
      join(projectDir, 'gradle', 'wrapper', 'gradle-wrapper.properties'),
      `distributionBase=GRADLE_USER_HOME
distributionPath=wrapper/dists
distributionUrl=https\\://services.gradle.org/distributions/gradle-8.5-bin.zip
networkTimeout=10000
validateDistributionUrl=true
zipStoreBase=GRADLE_USER_HOME
zipStorePath=wrapper/dists
`
    );

    // Create gradlew script
    writeFileSync(
      join(projectDir, 'gradlew'),
      GRADLEW_SCRIPT
    );
    chmodSync(join(projectDir, 'gradlew'), 0o755);

    writeFileSync(
      join(projectDir, 'gradlew.bat'),
      GRADLEW_BAT_SCRIPT
    );
  }

  // gradle.properties
  writeFileSync(
    join(projectDir, 'gradle.properties'),
    `# Project-wide Gradle settings.
org.gradle.jvmargs=-Xmx2048m -Dfile.encoding=UTF-8
org.gradle.parallel=true
org.gradle.caching=true
android.useAndroidX=true
${language === 'kotlin' ? 'kotlin.code.style=official' : ''}
`
  );

  // .gitignore
  writeFileSync(
    join(projectDir, '.gitignore'),
    `*.iml
.gradle
/local.properties
/.idea
.DS_Store
/build
/captures
.externalNativeBuild
.cxx
local.properties
*.apk
*.aab
*.jks
*.keystore
`
  );

  // simpleapk.yaml config
  logger.step('Creating simpleapk.yaml...');
  const config = {
    ...DEFAULT_CONFIG,
    app: {
      ...DEFAULT_CONFIG.app,
      name,
      package: packageName,
      minSdk,
      targetSdk,
      compileSdk: targetSdk,
    },
    build: {
      ...DEFAULT_CONFIG.build,
      language,
    },
  };
  writeConfig(config, projectDir);

  logger.blank();
  logger.success(`Project "${name}" created successfully!`);
  logger.blank();
  logger.info('Next steps:');
  console.log(`
  cd ${name}
  simpleapk doctor          # Check your environment
  simpleapk build           # Build debug APK
  simpleapk build --release # Build release APK
  simpleapk run             # Build and install on device
`);
}

const GRADLEW_SCRIPT = `#!/bin/sh
#
# Gradle start up script for POSIX generated by SimpleAPK
#

# Resolve links
APP_NAME="Gradle"
MAX_FD="maximum"

warn () { echo "$*"; }
die () { echo "$*"; exit 1; }

# OS specific support
cygwin=false
msys=false
darwin=false
nonstop=false
case "$(uname)" in
  CYGWIN* ) cygwin=true ;;
  Darwin* ) darwin=true ;;
  MSYS* | MINGW* ) msys=true ;;
  NonStop* ) nonstop=true ;;
esac

# Determine the Java command to use to start the JVM.
if [ -n "$JAVA_HOME" ] ; then
    JAVACMD="$JAVA_HOME/bin/java"
    if [ ! -x "$JAVACMD" ] ; then
        die "ERROR: JAVA_HOME is set to an invalid directory: $JAVA_HOME"
    fi
else
    JAVACMD="java"
    command -v java >/dev/null 2>&1 || die "ERROR: JAVA_HOME is not set and no 'java' command could be found."
fi

# Setup classpath
CLASSPATH=$APP_HOME/gradle/wrapper/gradle-wrapper.jar

# Determine app home
PRG="$0"
while [ -h "$PRG" ] ; do
    ls=$(ls -ld "$PRG")
    link=$(expr "$ls" : '.*-> \\(.*\\)$')
    if expr "$link" : '/.*' > /dev/null; then
        PRG="$link"
    else
        PRG=$(dirname "$PRG")"/$link"
    fi
done
APP_HOME=$(cd "$(dirname "$PRG")" && pwd -P) || exit

# Collect JVM args
DEFAULT_JVM_OPTS='"-Xmx64m" "-Xms64m"'

exec "$JAVACMD" $DEFAULT_JVM_OPTS $JAVA_OPTS $GRADLE_OPTS \\
  "-Dorg.gradle.appname=$APP_NAME" \\
  -classpath "$CLASSPATH" \\
  org.gradle.wrapper.GradleWrapperMain "$@"
`;

const GRADLEW_BAT_SCRIPT = `@rem Gradle startup script for Windows generated by SimpleAPK
@if "%DEBUG%"=="" @echo off

set DEFAULT_JVM_OPTS="-Xmx64m" "-Xms64m"

set DIRNAME=%~dp0
if "%DIRNAME%"=="" set DIRNAME=.
@rem This is normally unused
set APP_BASE_NAME=%~n0
set APP_HOME=%DIRNAME%

@rem Resolve any "." and ".." in APP_HOME to make it shorter.
for %%i in ("%APP_HOME%") do set APP_HOME=%%~fi

@rem Find java.exe
if defined JAVA_HOME goto findJavaFromJavaHome

set JAVA_EXE=java.exe
%JAVA_EXE% -version >NUL 2>&1
if %ERRORLEVEL% equ 0 goto execute

echo ERROR: JAVA_HOME is not set and no 'java' command could be found.
goto fail

:findJavaFromJavaHome
set JAVA_HOME=%JAVA_HOME:"=%
set JAVA_EXE=%JAVA_HOME%/bin/java.exe
if exist "%JAVA_EXE%" goto execute
echo ERROR: JAVA_HOME is set to an invalid directory: %JAVA_HOME%
goto fail

:execute
set CLASSPATH=%APP_HOME%\\gradle\\wrapper\\gradle-wrapper.jar

"%JAVA_EXE%" %DEFAULT_JVM_OPTS% %JAVA_OPTS% %GRADLE_OPTS% ^
  "-Dorg.gradle.appname=%APP_BASE_NAME%" ^
  -classpath "%CLASSPATH%" ^
  org.gradle.wrapper.GradleWrapperMain %*

:end
@rem End local scope for the variables with windows NT shell
if %ERRORLEVEL% equ 0 goto mainEnd
:fail
rem Set variable GRADLE_EXIT_CONSOLE if you need the _script_ return code instead of the _cmd.exe /c_ return code!
exit /b 1
:mainEnd
endlocal
`;
