import { PenTool, Wifi, WifiOff, TestTube } from "lucide-react";

const Header = ({ apiAvailable, useMockApi }) => {
  const getStatusInfo = () => {
    if (apiAvailable === null) {
      return { icon: TestTube, text: "Checking...", color: "text-yellow-500" };
    } else if (apiAvailable && !useMockApi) {
      return { icon: Wifi, text: "API Connected", color: "text-green-500" };
    } else {
      return { icon: WifiOff, text: "Demo Mode", color: "text-orange-500" };
    }
  };

  const statusInfo = getStatusInfo();
  const StatusIcon = statusInfo.icon;
  return (
    <header className="bg-white shadow-sm border-b border-gray-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          <div className="flex items-center">
            <div className="flex-shrink-0 flex items-center">
              <PenTool className="h-8 w-8 text-blue-600" />
              <div className="ml-3">
                <h1 className="text-2xl font-bold text-gray-900">
                  AccureIQ Signature Verification
                </h1>
                <p className="text-sm text-gray-500">
                  Advanced signature verification with enhanced accuracy
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center space-x-4">
            <div className="flex items-center space-x-2">
              <StatusIcon className={`h-4 w-4 ${statusInfo.color}`} />
              <span className={`text-sm font-medium ${statusInfo.color}`}>
                {statusInfo.text}
              </span>
            </div>
            <div className="text-sm text-gray-500">Powered by AccureIQ</div>
          </div>
        </div>
      </div>
    </header>
  );
};

export default Header;
